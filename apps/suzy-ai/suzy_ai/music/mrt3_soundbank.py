"""Local, durable WAV samples and a bounded-query SQLite catalogue."""
from __future__ import annotations

import hashlib
import io
import json
import math
import os
from pathlib import Path
import re
import sqlite3
import secrets
import tempfile
from contextlib import contextmanager
from datetime import datetime, timezone
import wave

MAX_LOOP_SECONDS = 10
MAX_WAV = 44 + MAX_LOOP_SECONDS * 48000 * 2 * 2
MAX_METADATA = 96 * 1024
PAGE_SIZE = 40
COLLECTION_LIMIT = 100
ID = re.compile(r"[0-9a-f]{64}")
KINDS = {"human", "ai", "import", "dry", "dry-voice", "synthetic", "soundbank"}
DEFAULT_ROOT = Path.home() / "Documents" / "TOAST"


class Soundbank:
    def __init__(self, root=None):
        self.root = Path(root if root is not None else DEFAULT_ROOT).expanduser()
        self.audio = self.root / "Soundbank"
        self.db = self.root / "soundbank.sqlite3"

    @contextmanager
    def connect(self):
        self.root.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.audio.mkdir(mode=0o700, exist_ok=True)
        try:
            fd = os.open(self.db, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        except FileExistsError:
            pass
        else:
            os.close(fd)
        db = sqlite3.connect(self.db, timeout=10)
        db.row_factory = sqlite3.Row
        try:
            db.execute("PRAGMA busy_timeout=10000")
            db.execute("PRAGMA foreign_keys=ON")
            db.execute("""CREATE TABLE IF NOT EXISTS samples (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL,
                sha256 TEXT NOT NULL, frames INTEGER NOT NULL, channels INTEGER NOT NULL,
                sample_rate INTEGER NOT NULL, bytes INTEGER NOT NULL,
                filename TEXT NOT NULL, created_at TEXT NOT NULL,
                favorite INTEGER NOT NULL DEFAULT 0, metadata TEXT NOT NULL
            )""")
            db.execute("CREATE INDEX IF NOT EXISTS samples_order ON samples(created_at DESC, id DESC)")
            db.execute("""CREATE TABLE IF NOT EXISTS collections (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT UNIQUE NOT NULL,
                created_at TEXT NOT NULL, updated_at TEXT NOT NULL, snapshot TEXT
            )""")
            db.execute("""CREATE TABLE IF NOT EXISTS collection_samples (
                collection_id TEXT NOT NULL REFERENCES collections(id),
                sample_id TEXT NOT NULL REFERENCES samples(id),
                PRIMARY KEY(collection_id,sample_id)
            )""")
            db.commit()
            yield db
            db.commit()
        except BaseException:
            db.rollback()
            raise
        finally:
            db.close()

    @staticmethod
    def _summary(row):
        result = dict(row)
        result.pop("metadata", None)
        result["favorite"] = bool(result["favorite"])
        return result

    def _path(self, row):
        # Only generated filenames are ever read; never accept a path from HTTP.
        filename = row["filename"]
        if not re.fullmatch(r"[a-z0-9_-]+\.wav", filename):
            raise ValueError("Invalid catalogue filename.")
        path = self.audio / filename
        if path.is_symlink():
            raise ValueError("Sample file must not be a symbolic link.")
        return path

    @staticmethod
    def _validate(raw, metadata):
        if not isinstance(raw, bytes) or not 44 < len(raw) <= MAX_WAV:
            raise ValueError("Use a short mono/stereo WAV of at most ten seconds.")
        if not isinstance(metadata, dict) or set(metadata) != {"name","kind","session_id","take_uid","revision","provenance"}:
            raise ValueError("Expected sample identity and provenance.")
        for field, limit in (("name", 160), ("session_id", 120), ("take_uid", 160)):
            value = metadata[field]
            if not isinstance(value, str) or not value.strip() or len(value) > limit or any(ord(c) < 32 for c in value):
                raise ValueError("Invalid sample " + field + ".")
        if metadata["kind"] not in KINDS or not isinstance(metadata["provenance"], dict):
            raise ValueError("Invalid sample provenance.")
        if type(metadata["revision"]) is not int or not 1 <= metadata["revision"] <= 1000000:
            raise ValueError("Invalid take revision.")
        if not metadata["take_uid"].startswith(metadata["session_id"] + ":"):
            raise ValueError("Take identity does not match session.")
        encoded = json.dumps(metadata, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
        if len(encoded.encode()) > MAX_METADATA:
            raise ValueError("Sample provenance is too large.")
        with wave.open(io.BytesIO(raw), "rb") as w:
            frames, channels, rate = w.getnframes(), w.getnchannels(), w.getframerate()
            if channels not in (1, 2) or rate != 48000 or w.getsampwidth() != 2 or not 0 < frames <= MAX_LOOP_SECONDS * rate:
                raise ValueError("Expected mono/stereo 48 kHz 16-bit PCM, at most ten seconds.")
            if len(w.readframes(frames)) != frames * channels * 2:
                raise ValueError("Incomplete WAV.")
        return frames, channels, rate, encoded

    def save(self, raw, metadata):
        frames, channels, rate, encoded = self._validate(raw, metadata)
        digest = hashlib.sha256(raw).hexdigest()
        sample_id = hashlib.sha256(json.dumps([metadata["take_uid"],metadata["revision"],digest]).encode()).hexdigest()
        slug = re.sub(r"[^a-z0-9_-]+", "-", metadata["name"].lower()).strip("-")[:48] or "sample"
        filename = slug + "-" + sample_id + ".wav"
        with self.connect() as db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT * FROM samples WHERE id=?", (sample_id,)).fetchone()
            if row is not None:
                path = self._path(row)
                # A manually removed/corrupted WAV is recoverable by saving again.
                if not path.is_file() or path.stat().st_size != len(raw) or path.read_bytes() != raw:
                    self._write(path, raw)
                return self._summary(row)
            path = self.audio / filename
            self._write(path, raw)
            db.execute("""INSERT INTO samples
                (id,name,kind,sha256,frames,channels,sample_rate,bytes,filename,created_at,metadata)
                VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
                (sample_id,metadata["name"],metadata["kind"],digest,frames,channels,rate,len(raw),filename,
                 datetime.now(timezone.utc).isoformat(),encoded))
            return self._summary(db.execute("SELECT * FROM samples WHERE id=?", (sample_id,)).fetchone())

    @staticmethod
    def _write(path, raw):
        # Same-directory atomic rename: catalogue rows only reference complete WAVs.
        with tempfile.NamedTemporaryFile(dir=path.parent, prefix=".toast-", delete=False) as tmp:
            name = tmp.name
            try:
                tmp.write(raw)
                tmp.flush()
                os.fsync(tmp.fileno())
                tmp.close()
                os.replace(name, path)
            finally:
                Path(name).unlink(missing_ok=True)

    def list(self, query="", favorites=False, kind="", offset=0, collection_id=""):
        if not isinstance(query, str) or len(query) > 160 or kind not in KINDS | {""} or not 0 <= offset <= 1000000:
            raise ValueError("Invalid search.")
        where = ["1=1"]
        args = []
        if query:
            where.append("(instr(lower(name),lower(?))>0 OR instr(lower(metadata),lower(?))>0)")
            args.extend((query,query))
        if favorites:
            where.append("favorite=1")
        if kind:
            where.append("kind=?")
            args.append(kind)
        with self.connect() as db:
            if collection_id:
                self._collection_row(db, collection_id)
                where.append("id IN (SELECT sample_id FROM collection_samples WHERE collection_id=?)")
                args.append(collection_id)
            constraint = " AND ".join(where)
            count = db.execute("SELECT count(*) FROM samples WHERE " + constraint, args).fetchone()[0]
            rows = db.execute("SELECT * FROM samples WHERE " + constraint + " ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?",
                              (*args,PAGE_SIZE,offset)).fetchall()
            return {"samples": [self._summary(row) for row in rows], "count": count,
                    "next_offset": offset + PAGE_SIZE if offset + PAGE_SIZE < count else None,
                    "root": str(self.root)}

    @staticmethod
    def _row(db, sample_id):
        if not isinstance(sample_id, str) or not ID.fullmatch(sample_id):
            raise ValueError("Invalid sample ID.")
        row = db.execute("SELECT * FROM samples WHERE id=?", (sample_id,)).fetchone()
        if row is None:
            raise FileNotFoundError("Sample not found.")
        return row

    def details(self, sample_id):
        with self.connect() as db:
            row = self._row(db, sample_id)
            return {**self._summary(row), "metadata": json.loads(row["metadata"])}

    def read(self, sample_id):
        with self.connect() as db:
            row = self._row(db, sample_id)
            path = self._path(row)
            if not path.is_file() or path.stat().st_size != row["bytes"]:
                raise FileNotFoundError("Sample WAV is missing or damaged.")
            raw = path.read_bytes()
            if hashlib.sha256(raw).hexdigest() != row["sha256"]:
                raise ValueError("Sample WAV did not match its stored checksum.")
            return raw

    def favorite(self, sample_id, favorite):
        if type(favorite) is not bool:
            raise ValueError("Expected a favorite boolean.")
        with self.connect() as db:
            self._row(db, sample_id)
            db.execute("UPDATE samples SET favorite=? WHERE id=?", (int(favorite), sample_id))
            return self._summary(self._row(db, sample_id))


    @staticmethod
    def _collection_row(db, collection_id):
        if not isinstance(collection_id, str) or not ID.fullmatch(collection_id):
            raise ValueError("Invalid soundbank ID.")
        row = db.execute("SELECT * FROM collections WHERE id=?", (collection_id,)).fetchone()
        if row is None:
            raise FileNotFoundError("Named soundbank not found.")
        return row

    @staticmethod
    def _collection_summary(db, row):
        count = db.execute("SELECT count(*) FROM collection_samples WHERE collection_id=?", (row["id"],)).fetchone()[0]
        return {"id": row["id"], "name": row["name"], "created_at": row["created_at"],
                "updated_at": row["updated_at"], "count": count, "capacity": COLLECTION_LIMIT,
                "has_snapshot": row["snapshot"] is not None}

    def create_collection(self, name):
        if not isinstance(name, str) or not name.strip() or len(name.strip()) > 80 or any(ord(c) < 32 for c in name):
            raise ValueError("Name your soundbank (1–80 characters).")
        name = name.strip()
        now = datetime.now(timezone.utc).isoformat()
        with self.connect() as db:
            db.execute("BEGIN IMMEDIATE")
            if db.execute("SELECT 1 FROM collections WHERE name_key=?", (name.casefold(),)).fetchone():
                raise ValueError("That soundbank name already exists. Open it instead.")
            cid = secrets.token_hex(32)
            db.execute("INSERT INTO collections VALUES (?,?,?,?,?,NULL)", (cid,name,name.casefold(),now,now))
            return self._collection_summary(db,self._collection_row(db,cid))

    def collections(self, query="", offset=0):
        if not isinstance(query, str) or len(query)>80 or not 0<=offset<=1000000:
            raise ValueError("Invalid soundbank search.")
        with self.connect() as db:
            args=(query.casefold(),)
            where="instr(name_key,?)>0"
            count=db.execute("SELECT count(*) FROM collections WHERE "+where,args).fetchone()[0]
            rows=db.execute("SELECT * FROM collections WHERE "+where+" ORDER BY updated_at DESC,id LIMIT ? OFFSET ?",(*args,PAGE_SIZE,offset)).fetchall()
            return {"collections":[self._collection_summary(db,row) for row in rows],"count":count,
                    "next_offset":offset+PAGE_SIZE if offset+PAGE_SIZE<count else None}

    def collection(self, collection_id):
        with self.connect() as db:
            row=self._collection_row(db,collection_id)
            ids=[r[0] for r in db.execute("SELECT sample_id FROM collection_samples WHERE collection_id=?",(collection_id,))]
            snapshot=json.loads(row["snapshot"]) if row["snapshot"] else None
            if snapshot is not None:
                self._snapshot(snapshot,set(ids))
            return {**self._collection_summary(db,row),"snapshot":snapshot,"sample_ids":ids}

    @staticmethod
    def _snapshot(snapshot, ids):
        required={"schema","cycle_frames","title","notes","master_gain","loop","tracks","session_id"}
        if not isinstance(snapshot,dict) or set(snapshot) not in (required,required|{"arrangement"}) or snapshot["schema"]!=1:
            raise ValueError("Invalid mixer snapshot.")
        if type(snapshot["cycle_frames"]) is not int or not 0<snapshot["cycle_frames"]<=MAX_LOOP_SECONDS*48000:
            raise ValueError("Invalid loop clock.")
        for key,limit in (("title",80),("notes",1000),("session_id",120)):
            if not isinstance(snapshot[key],str) or len(snapshot[key])>limit:
                raise ValueError("Invalid snapshot text.")
        def gain(x):
            return type(x) in (int,float) and math.isfinite(x) and 0<=x<=1
        if not gain(snapshot["master_gain"]) or type(snapshot["loop"]) is not bool:
            raise ValueError("Invalid mixer settings.")
        tracks=snapshot["tracks"]
        if not isinstance(tracks,list) or not 1<=len(tracks)<=17:
            raise ValueError("Invalid live mixer track count.")
        keys=set()
        for t in tracks:
            if not isinstance(t,dict) or set(t)!={"key","sample_id","name","gain","muted","solo","profile","role","prompt","input","transpose"}:
                raise ValueError("Invalid mixer track.")
            key=t["key"]
            if not isinstance(key,str) or not re.fullmatch(r"A|[VM][1-9][0-9]{0,5}",key) or key in keys:
                raise ValueError("Invalid or repeated mixer track key.")
            keys.add(key)
            if t["sample_id"] not in ids or not gain(t["gain"]) or type(t["muted"]) is not bool or type(t["solo"]) is not bool:
                raise ValueError("Invalid sample or mixer settings.")
            if type(t["transpose"]) is not int or not -12<=t["transpose"]<=12:
                raise ValueError("Invalid original transposition.")
            for k,n in (("name",160),("profile",80),("role",80),("prompt",500),("input",80)):
                if not isinstance(t[k],str) or len(t[k])>n:
                    raise ValueError("Invalid mixer track text.")
        if any(sum(k.startswith(p) for k in keys)>8 for p in ("V","M")):
            raise ValueError("Snapshot exceeds the live mixer limit.")
        if "arrangement" in snapshot:
            Soundbank._validate_arrangement(snapshot["arrangement"],snapshot["cycle_frames"],keys)
        return json.dumps(snapshot,ensure_ascii=False,allow_nan=False,separators=(",",":"))

    @staticmethod
    def _validate_arrangement(a, clock, keys):
        """Optional timeline metadata only; audio remains in immutable WAVs."""
        if not isinstance(a,dict) or set(a)!={"cycles","clips","film"}:
            raise ValueError("Invalid saved arrangement.")
        cycles=a["cycles"]
        if type(cycles) is not int or not 1<=cycles<=min(64,120*48000//clock):
            raise ValueError("Invalid saved arrangement length.")
        def placement(c, ids):
            if (type(c.get("id")) is not int or not 1<=c["id"]<=2**53-1 or c["id"] in ids
                or type(c.get("start")) is not int or type(c.get("repeats")) is not int
                or c["start"]<0 or c["repeats"]<1 or c["start"]+c["repeats"]>cycles):
                raise ValueError("Invalid clip placement.")
            ids.add(c["id"])
            return range(c["start"],c["start"]+c["repeats"])
        if not isinstance(a["clips"],list) or len(a["clips"])>128:
            raise ValueError("Invalid audio clips.")
        used=set()
        ids=set()
        for c in a["clips"]:
            if not isinstance(c,dict) or set(c)!={"id","track","start","repeats"} or not isinstance(c["track"],str) or c["track"] not in keys:
                raise ValueError("Invalid audio clip track.")
            for n in placement(c,ids):
                tag=(c["track"],n)
                if tag in used:
                    raise ValueError("Audio clips overlap.")
                used.add(tag)
        film=a["film"]
        if not isinstance(film,dict) or set(film)!={"format","fallback","clips"} or film["format"] not in ("portrait","landscape","square"):
            raise ValueError("Invalid saved film.")
        fields={"scene","palette","seed","caption"}
        def appearance(c):
            if (c.get("scene") not in ("latent","waterfront","gastown","window","hastings","harbour","route")
                or c.get("palette") not in ("afterimage","glacial","violet")
                or not isinstance(c.get("seed"),str) or len(c["seed"])>80
                or not isinstance(c.get("caption"),str) or len(c["caption"])>96):
                raise ValueError("Invalid visual scene settings.")
        fallback=film["fallback"]
        if not isinstance(fallback,dict) or set(fallback)!=fields:
            raise ValueError("Invalid default scene.")
        appearance(fallback)
        if not isinstance(film["clips"],list) or len(film["clips"])>64:
            raise ValueError("Invalid visual clips.")
        used=set()
        ids=set()
        for c in film["clips"]:
            if not isinstance(c,dict) or set(c)!=fields|{"id","start","repeats"}:
                raise ValueError("Invalid visual clip.")
            appearance(c)
            for n in placement(c,ids):
                if n in used:
                    raise ValueError("Visual clips overlap.")
                used.add(n)

    def add_to_collection(self, collection_id, sample_ids, snapshot=None):
        if not isinstance(sample_ids,list) or not 1<=len(sample_ids)<=COLLECTION_LIMIT or any(not isinstance(i,str) or not ID.fullmatch(i) for i in sample_ids):
            raise ValueError("Choose 1–100 saved samples.")
        ids=set(sample_ids)
        encoded=self._snapshot(snapshot,ids) if snapshot is not None else None
        with self.connect() as db:
            db.execute("BEGIN IMMEDIATE")
            self._collection_row(db,collection_id)
            existing={r[0] for r in db.execute("SELECT sample_id FROM collection_samples WHERE collection_id=?",(collection_id,))}
            if len(existing|ids)>COLLECTION_LIMIT:
                raise ValueError("This soundbank holds at most 100 unique samples. Create another bank or remove a membership.")
            for sid in ids:
                self._row(db,sid)
            db.executemany("INSERT OR IGNORE INTO collection_samples VALUES (?,?)",((collection_id,sid) for sid in ids))
            now=datetime.now(timezone.utc).isoformat()
            if encoded is not None:
                db.execute("UPDATE collections SET snapshot=?,updated_at=? WHERE id=?",(encoded,now,collection_id))
            else:
                db.execute("UPDATE collections SET updated_at=? WHERE id=?",(now,collection_id))
            return self._collection_summary(db,self._collection_row(db,collection_id))

    def remove_from_collection(self, collection_id, sample_id):
        with self.connect() as db:
            db.execute("BEGIN IMMEDIATE")
            row=self._collection_row(db,collection_id)
            self._row(db,sample_id)
            # Retain referenced samples until the saved mixer snapshot is replaced.
            if row["snapshot"] and any(t["sample_id"]==sample_id for t in json.loads(row["snapshot"])["tracks"]):
                raise ValueError("Sample belongs to the saved mixer snapshot. Save a different mixer snapshot first.")
            db.execute("DELETE FROM collection_samples WHERE collection_id=? AND sample_id=?",(collection_id,sample_id))
            db.execute("UPDATE collections SET updated_at=? WHERE id=?",(datetime.now(timezone.utc).isoformat(),collection_id))
            return self._collection_summary(db,self._collection_row(db,collection_id))
