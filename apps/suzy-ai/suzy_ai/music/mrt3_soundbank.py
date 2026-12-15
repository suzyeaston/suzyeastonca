"""Local, durable WAV samples and a bounded-query SQLite catalogue."""
from __future__ import annotations

import hashlib
import io
import json
import os
from pathlib import Path
import re
import sqlite3
import tempfile
from contextlib import contextmanager
from datetime import datetime, timezone
import wave

MAX_WAV = 44 + 8 * 48000 * 2 * 2
MAX_METADATA = 96 * 1024
PAGE_SIZE = 40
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
            db.execute("""CREATE TABLE IF NOT EXISTS samples (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL,
                sha256 TEXT NOT NULL, frames INTEGER NOT NULL, channels INTEGER NOT NULL,
                sample_rate INTEGER NOT NULL, bytes INTEGER NOT NULL,
                filename TEXT NOT NULL, created_at TEXT NOT NULL,
                favorite INTEGER NOT NULL DEFAULT 0, metadata TEXT NOT NULL
            )""")
            db.execute("CREATE INDEX IF NOT EXISTS samples_order ON samples(created_at DESC, id DESC)")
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
            raise ValueError("Use a short mono/stereo WAV of at most eight seconds.")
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
            if channels not in (1, 2) or rate != 48000 or w.getsampwidth() != 2 or not 0 < frames <= 8 * rate:
                raise ValueError("Expected mono/stereo 48 kHz 16-bit PCM, at most eight seconds.")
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

    def list(self, query="", favorites=False, kind="", offset=0):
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
