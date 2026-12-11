#!/usr/bin/env python3
"""Lumivance local-server TTS engine (edge-tts), resident process.

Protocol: one JSON object per stdin line
  {"id": "...", "text": "...", "voice": "zh-CN-XiaoxiaoNeural"}
One JSON object per stdout line
  {"id": "...", "ok": true, "audioBase64": "...", "format": "mp3"}
  {"id": "...", "ok": false, "error": "..."}

Synthesis runs on the owner's PC via the free Microsoft Edge speech
service (edge-tts): no API key or quota, but the reply text is sent to
that service to be spoken. Audio is returned in memory; nothing is
written to disk and text is not logged. Voice defaults to env
LUMIVANCE_TTS_VOICE (zh-CN-XiaoxiaoNeural, Chinese female).
Install: powershell -File scripts\\install-tts.ps1
"""
import asyncio
import base64
import json
import os
import sys


def emit(obj):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


async def synthesize(text, voice):
    import edge_tts

    communicate = edge_tts.Communicate(text, voice)
    chunks = []
    async for chunk in communicate.stream():
        if chunk.get("type") == "audio" and chunk.get("data"):
            chunks.append(chunk["data"])
    return b"".join(chunks)


def main():
    try:
        import edge_tts  # noqa: F401
    except ImportError:
        emit({"id": None, "ok": False, "fatal": "ENGINE_NOT_INSTALLED",
              "error": "edge-tts 未安装"})
        return 2
    default_voice = os.environ.get("LUMIVANCE_TTS_VOICE", "").strip() or "zh-CN-XiaoxiaoNeural"
    emit({"id": None, "ok": True, "ready": True, "voice": default_voice})
    while True:
        line = sys.stdin.readline()
        if not line:
            break
        line = line.strip()
        if not line:
            continue
        req_id = None
        try:
            req = json.loads(line)
            req_id = req.get("id")
            text = str(req.get("text", "")).strip()
            if not text:
                raise ValueError("朗读文本为空")
            voice = str(req.get("voice", "")).strip() or default_voice
            audio = asyncio.run(asyncio.wait_for(synthesize(text, voice), timeout=45))
            if not audio:
                raise ValueError("合成结果为空")
            emit({"id": req_id, "ok": True, "format": "mp3",
                  "audioBase64": base64.b64encode(audio).decode("ascii")})
        except Exception as exc:
            emit({"id": req_id, "ok": False, "error": f"语音合成失败：{exc}"})
    return 0


if __name__ == "__main__":
    sys.exit(main())
