"""Optional bounded local-model advice; never sends audio or controls."""
from dataclasses import replace
import json
import threading

from ..inference import from_environment, InferenceError

IDEAS = {
    "space": "Mute the busiest pitched layer. Leave two bars for a vocal or single-note answer.",
    "bass": "Try a sparse root-note bass under the existing harmony; leave rests between notes.",
    "answer": "Play a short motif in the space after the vocal, then leave the next phrase empty.",
    "lift": "Bring back one percussion layer and a high texture, not every track at once.",
    "resolve": "Return to the opening chord and remove layers until only one motif remains.",
}
_LOCK = threading.Lock()


class CompositionUnavailable(RuntimeError):
    pass


def suggest(data, *, adapter=None):
    if (not isinstance(data, dict) or set(data) != {"bank", "bpm", "layers", "intent"}
            or data["bank"] not in ("sketch", "accelerando")
            or type(data["bpm"]) is not int or not 60 <= data["bpm"] <= 190
            or type(data["layers"]) is not int or not 0 <= data["layers"] <= 128
            or data["intent"] not in ("contrast", "space", "energy", "resolve")):
        raise ValueError("Invalid composition context")
    if not _LOCK.acquire(blocking=False):
        raise CompositionUnavailable("Local composition model busy")
    try:
        if adapter is None:
            adapter = replace(from_environment(), timeout=5.0, max_response_bytes=8192)
        answer = adapter.complete([
            {"role": "system", "content": "You are a musical arrangement partner. You cannot hear audio. Select ONE musical idea from this list using only the supplied context. Return exactly JSON with one key idea and a value from: " + json.dumps(IDEAS)},
            {"role": "user", "content": json.dumps(data)},
        ], max_tokens=64)
        result = json.loads(answer)
        if not isinstance(result, dict) or set(result) != {"idea"} or type(result["idea"]) is not str or result["idea"] not in IDEAS:
            raise ValueError("Invalid model idea")
        return {"source": "local-model", "idea": result["idea"], "text": IDEAS[result["idea"]]}
    except (InferenceError, ValueError, TypeError, RecursionError):
        raise CompositionUnavailable("Local composition model unavailable") from None
    finally:
        _LOCK.release()
