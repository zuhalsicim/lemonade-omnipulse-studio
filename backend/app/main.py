from __future__ import annotations

import base64
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import httpx

from .lemonade_client import (
    DEFAULT_LEMONADE_URL,
    LemonadeClient,
    _make_demo_svg_png_data_uri,
    generate_procedural_obj,
)
from .parallel_arena import (
    DEFAULT_COUNCIL_PROMPTS,
    run_benchmark_suite,
    run_parallel_arena,
    run_reasoning_sweep,
)
from .schemas import (
    AudioGenRequest,
    BenchmarkSuiteRequest,
    ImageGenRequest,
    McpCallRequest,
    Mesh3DGenRequest,
    ModelActionRequest,
    OmniChatRequest,
    ParallelArenaRequest,
    ReasoningSweepRequest,
    RouterValidateRequest,
    SpeechGenRequest,
    VideoGenRequest,
)

app = FastAPI(
    title="Lemonade OmniPulse Studio",
    description=(
        "Local-first Omni-Model Workbench, 8-Slot Parallel Arena, x_lemonade_context KV-Cache Telemetry, "
        "Reasoning Effort Profiler & MCP Explorer for AMD Lemonade Server v2026.52.0+"
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _client(lemonade_url: str | None = None) -> LemonadeClient:
    return LemonadeClient(base_url=lemonade_url or DEFAULT_LEMONADE_URL)


@app.get("/api/status")
async def api_status(lemonade_url: str | None = Query(default=None)) -> dict[str, Any]:
    cli = _client(lemonade_url)
    probe = await cli.probe_live()
    if probe["connected"]:
        sys_info = await cli.get_system_info()
        sys_stats = await cli.get_system_stats()
        stats = await cli.get_stats()
    else:
        sys_info = cli.replay_system_info()
        sys_stats = cli.replay_system_stats()
        stats = cli.replay_stats()
    return {
        "studio_version": "1.0.0",
        "lemonade": probe,
        "system_info": sys_info,
        "system_stats": sys_stats,
        "last_request_stats": stats,
    }


@app.get("/api/models")
async def api_models(lemonade_url: str | None = Query(default=None)) -> dict[str, Any]:
    return await _client(lemonade_url).list_models()


@app.post("/api/models/{action}")
async def api_model_action(
    action: str,
    req: ModelActionRequest,
    lemonade_url: str | None = Query(default=None),
) -> dict[str, Any]:
    if action not in {"load", "unload", "pull"}:
        raise HTTPException(status_code=400, detail=f"Unsupported model action: {action}")
    cli = _client(lemonade_url)
    probe = await cli.probe_live()
    if not probe["connected"]:
        raise HTTPException(
            status_code=503,
            detail=f"Lemonade Server not reachable at {cli.base_url}. Start lemond / lemonade-server first.",
        )
    try:
        extra: dict[str, Any] = {}
        if action == "load":
            if req.ctx_size is not None:
                extra["ctx_size"] = req.ctx_size
            if req.parallel_requests is not None:
                extra["parallel_requests"] = req.parallel_requests
        return await cli.model_action(action, req.model_name, extra=extra or None)
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=exc.response.status_code, detail=exc.response.text) from exc


@app.get("/api/presets/council")
async def api_council_presets() -> dict[str, Any]:
    return {"presets": [p.model_dump() for p in DEFAULT_COUNCIL_PROMPTS]}


@app.post("/api/omni/chat")
async def api_omni_chat(
    req: OmniChatRequest,
    lemonade_url: str | None = Query(default=None),
) -> dict[str, Any]:
    cli = _client(lemonade_url)
    try:
        res = await cli.omni_chat(req)
        return res.model_dump()
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=exc.response.status_code, detail=exc.response.text) from exc


@app.post("/api/parallel/run")
async def api_parallel_run(
    req: ParallelArenaRequest,
    lemonade_url: str | None = Query(default=None),
) -> dict[str, Any]:
    cli = _client(lemonade_url)
    res = await run_parallel_arena(cli, req)
    return res.model_dump()


@app.post("/api/reasoning/sweep")
async def api_reasoning_sweep(
    req: ReasoningSweepRequest,
    lemonade_url: str | None = Query(default=None),
) -> dict[str, Any]:
    cli = _client(lemonade_url)
    res = await run_reasoning_sweep(cli, req)
    return res.model_dump()


@app.post("/api/benchmark/run")
async def api_benchmark_run(
    req: BenchmarkSuiteRequest,
    lemonade_url: str | None = Query(default=None),
) -> dict[str, Any]:
    cli = _client(lemonade_url)
    res = await run_benchmark_suite(cli, req)
    return res.model_dump()


@app.post("/api/forge/image")
async def api_forge_image(
    req: ImageGenRequest,
    lemonade_url: str | None = Query(default=None),
) -> dict[str, Any]:
    cli = _client(lemonade_url)
    probe = await cli.probe_live()
    if req.demo_mode or not probe["connected"]:
        return {
            "mode": "replay",
            "model": req.model,
            "data_uri": _make_demo_svg_png_data_uri(req.prompt),
            "note": "Replay artwork shown. Connect Lemonade v2026.52.0 with SDXL-Turbo or Flux-2-Klein-4B for live diffusion.",
        }
    try:
        async with httpx.AsyncClient(timeout=180.0) as http:
            r = await http.post(
                f"{cli.base_url}/v1/images/generations",
                headers=cli._headers(),
                json={
                    "model": req.model,
                    "prompt": req.prompt,
                    "size": req.size,
                    "steps": req.steps,
                    "response_format": "b64_json",
                },
            )
            r.raise_for_status()
            payload = r.json()
            item = (payload.get("data") or [{}])[0]
            b64 = item.get("b64_json")
            data_uri = f"data:image/png;base64,{b64}" if b64 else item.get("url", "")
            return {"mode": "live", "model": req.model, "data_uri": data_uri, "raw": payload}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/forge/speech")
async def api_forge_speech(
    req: SpeechGenRequest,
    lemonade_url: str | None = Query(default=None),
) -> dict[str, Any]:
    cli = _client(lemonade_url)
    probe = await cli.probe_live()
    if req.demo_mode or not probe["connected"]:
        return {
            "mode": "replay",
            "model": req.model,
            "voice": req.voice,
            "audio_data_uri": None,
            "text_preview": req.input,
            "note": "Start Lemonade Server with kokoro-v1 loaded for live local MP3 speech synthesis via POST /v1/audio/speech.",
        }
    try:
        async with httpx.AsyncClient(timeout=120.0) as http:
            r = await http.post(
                f"{cli.base_url}/v1/audio/speech",
                headers=cli._headers(),
                json={"model": req.model, "input": req.input, "voice": req.voice},
            )
            r.raise_for_status()
            ctype = r.headers.get("content-type", "audio/mpeg").split(";")[0]
            b64 = base64.b64encode(r.content).decode("ascii")
            return {"mode": "live", "model": req.model, "voice": req.voice, "audio_data_uri": f"data:{ctype};base64,{b64}"}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/forge/audio")
async def api_forge_audio(
    req: AudioGenRequest,
    lemonade_url: str | None = Query(default=None),
) -> dict[str, Any]:
    cli = _client(lemonade_url)
    probe = await cli.probe_live()
    if req.demo_mode or not probe["connected"]:
        return {
            "mode": "replay",
            "model": req.model,
            "prompt": req.prompt,
            "duration": req.duration,
            "note": "Replay mode. Live POST /v1/audio/generations creates local music/SFX directly on Lemonade.",
        }
    try:
        async with httpx.AsyncClient(timeout=180.0) as http:
            r = await http.post(
                f"{cli.base_url}/v1/audio/generations",
                headers=cli._headers(),
                json={"model": req.model, "prompt": req.prompt, "duration": req.duration},
            )
            r.raise_for_status()
            return {"mode": "live", "model": req.model, "raw": r.json()}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/forge/video")
async def api_forge_video(
    req: VideoGenRequest,
    lemonade_url: str | None = Query(default=None),
) -> dict[str, Any]:
    cli = _client(lemonade_url)
    probe = await cli.probe_live()
    if req.demo_mode or not probe["connected"]:
        return {
            "mode": "replay",
            "model": req.model,
            "job": {
                "id": "vid_replay_wan22_001",
                "status": "completed",
                "progress": {"stage": "vae_decode", "completed": 16, "total": 16},
                "prompt": req.prompt,
            },
            "note": "Replay job tracking Lemonade v2026.52.0 /v1/videos stage/completed/total progress schema.",
        }
    try:
        async with httpx.AsyncClient(timeout=60.0) as http:
            r = await http.post(
                f"{cli.base_url}/v1/videos",
                headers=cli._headers(),
                json={"model": req.model, "prompt": req.prompt, "duration": req.duration, "fps": req.fps},
            )
            r.raise_for_status()
            return {"mode": "live", "model": req.model, "job": r.json()}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/forge/3d")
async def api_forge_3d(
    req: Mesh3DGenRequest,
    lemonade_url: str | None = Query(default=None),
) -> dict[str, Any]:
    cli = _client(lemonade_url)
    probe = await cli.probe_live()
    if req.demo_mode or not probe["connected"] or not req.image_base64:
        obj_text = generate_procedural_obj()
        return {
            "mode": "replay",
            "model": req.model,
            "format": "obj",
            "obj_data": obj_text,
            "vertices": len([ln for ln in obj_text.splitlines() if ln.startswith("v ")]),
            "faces": len([ln for ln in obj_text.splitlines() if ln.startswith("f ")]),
            "note": (
                "Interactive Wavefront OBJ preview generated. Supply an input image + live Hunyuan3D-2.1 on Lemonade "
                "for live POST /v1/3d/generations STL/OBJ mesh synthesis."
            ),
        }
    try:
        async with httpx.AsyncClient(timeout=300.0) as http:
            r = await http.post(
                f"{cli.base_url}/v1/3d/generations",
                headers=cli._headers(),
                json={
                    "model": req.model,
                    "image": req.image_base64,
                    "response_format": req.output_format,
                },
            )
            r.raise_for_status()
            return {"mode": "live", "model": req.model, "format": req.output_format, "raw": r.json()}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/mcp/rpc")
async def api_mcp_rpc(
    req: McpCallRequest,
    lemonade_url: str | None = Query(default=None),
) -> dict[str, Any]:
    return await _client(lemonade_url).mcp_rpc(req.method, req.params)


@app.post("/api/router/validate")
async def api_router_validate(
    req: RouterValidateRequest,
    lemonade_url: str | None = Query(default=None),
) -> dict[str, Any]:
    return await _client(lemonade_url).validate_router(req.config, demo_mode=req.demo_mode)


# Serve built Vite frontend if present
_FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if _FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=_FRONTEND_DIST / "assets"), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str) -> FileResponse:
        candidate = _FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(_FRONTEND_DIST / "index.html")
