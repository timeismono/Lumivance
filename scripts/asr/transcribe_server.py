#!/usr/bin/env python3
"""Lumivance local ASR engine (faster-whisper), resident process.

Protocol: one JSON object per stdin line
  {"id": "...", "audioBase64": "...", "filename": "voice.m4a"}
One JSON object per stdout line
  {"id": "...", "ok": true, "text": "..."} / {"id": "...", "ok": false, "error": "..."}

Audio is decoded in memory (PyAV via faster-whisper); nothing is written
to disk and transcripts are not logged. Model loads once at startup:
env LUMIVANCE_ASR_LOCAL_MODEL (default "small"), CPU int8.
First run downloads the model from Hugging Face into the local cache.
"""
import base64
import io
import json
import os
import sys


def emit(obj):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def main():
    model_name = os.environ.get("LUMIVANCE_ASR_LOCAL_MODEL", "small").strip() or "small"
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        emit({"id": None, "ok": False, "fatal": "ENGINE_NOT_INSTALLED",
              "error": "faster-whisper 未安装"})
        return 2
    try:
        model = WhisperModel(model_name, device="cpu", compute_type="int8")
    except Exception as exc:  # model download / load failure
        emit({"id": None, "ok": False, "fatal": "MODEL_LOAD_FAILED",
              "error": f"语音模型 {model_name} 加载失败：{exc}"})
        return 3
    emit({"id": None, "ok": True, "ready": True, "model": model_name})

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        req_id = None
        try:
            req = json.loads(line)
            req_id = req.get("id")
            audio = base64.b64decode(req.get("audioBase64", ""))
            if not audio:
                raise ValueError("录音为空")
            segments, _info = model.transcribe(
                io.BytesIO(audio),
                language="zh",
                vad_filter=True,
                beam_size=5,
            )
            text = "".join(seg.text for seg in segments).strip()
            emit({"id": req_id, "ok": True, "text": text})
        except Exception as exc:
            emit({"id": req_id, "ok": False, "error": f"本机转写失败：{exc}"})
    return 0


if __name__ == "__main__":
    sys.exit(main())
