from __future__ import annotations

import base64
from fastapi.testclient import TestClient

from app.lemonade_client import extract_omni_media, generate_procedural_obj, parse_lemonade_context
from app.main import app

client = TestClient(app)


def test_extract_omni_media_parses_inline_image_and_audio() -> None:
    fake_img = base64.b64encode(b"pngbytes").decode()
    fake_aud = base64.b64encode(b"mp3bytes").decode()
    raw = (
        "Here is your AMD Strix Halo concept:\n\n"
        f"![generated image](data:image/png;base64,{fake_img})\n"
        f"<audio>data:audio/mpeg;base64,{fake_aud}</audio>\n"
        "Enjoy local Omni inference!"
    )
    clean, media = extract_omni_media(raw)
    assert "Here is your AMD Strix Halo concept:" in clean
    assert "Enjoy local Omni inference!" in clean
    assert len(media) == 2
    assert media[0].kind == "image"
    assert media[0].mime_type == "image/png"
    assert media[1].kind == "audio"
    assert media[1].mime_type == "audio/mpeg"


def test_parse_lemonade_context_computes_kv_hit_rate() -> None:
    ctx = parse_lemonade_context(
        {
            "x_lemonade_context": {
                "slot_id": 3,
                "last_prompt_tokens": 200,
                "evaluated_prompt_tokens": 200,
                "cached_prompt_tokens": 150,
                "uncached_prompt_tokens": 50,
                "capacity_tokens": 40960,
                "retained_context_tokens": 4096,
            }
        }
    )
    assert ctx is not None
    assert ctx.slot_id == 3
    assert ctx.kv_cache_hit_rate == 75.0
    assert ctx.context_utilization_pct == 10.0


def test_procedural_obj_mesh_valid() -> None:
    obj = generate_procedural_obj()
    verts = [ln for ln in obj.splitlines() if ln.startswith("v ")]
    faces = [ln for ln in obj.splitlines() if ln.startswith("f ")]
    assert len(verts) == 26
    assert len(faces) == 48


def test_status_and_models_endpoints() -> None:
    r1 = client.get("/api/status")
    assert r1.status_code == 200
    body = r1.json()
    assert "system_info" in body
    assert "system_stats" in body

    r2 = client.get("/api/models")
    assert r2.status_code == 200
    assert len(r2.json()["data"]) >= 1


def test_omni_chat_replay_executes_client_merged_tools() -> None:
    r = client.post(
        "/api/omni/chat",
        json={
            "model": "LMX-Omni-5.5B-Lite",
            "messages": [{"role": "user", "content": "Inspect my AMD GPU and sketch a cyber rig"}],
            "reasoning_effort": "medium",
            "enable_client_tools": True,
            "demo_mode": True,
        },
    )
    assert r.status_code == 200
    data = r.json()
    assert data["mode"] == "replay"
    assert len(data["tool_executions"]) == 2
    assert len(data["media"]) == 1
    assert data["x_lemonade_context"]["capacity_tokens"] == 40960


def test_parallel_arena_8_slots_replay() -> None:
    r = client.post(
        "/api/parallel/run",
        json={"model": "Qwen3-0.6B-GGUF", "concurrency": 8, "warm_prefix_first": True, "demo_mode": True},
    )
    assert r.status_code == 200
    data = r.json()
    assert data["concurrency"] == 8
    assert len(data["results"]) == 8
    assert data["distinct_slot_ids"] == list(range(8))
    assert data["mean_kv_cache_hit_rate"] > 60.0


def test_reasoning_sweep_and_benchmark_suite() -> None:
    r1 = client.post(
        "/api/reasoning/sweep",
        json={"model": "Qwen3-0.6B-GGUF", "efforts": ["off", "low", "high"], "demo_mode": True},
    )
    assert r1.status_code == 200
    assert len(r1.json()["items"]) == 3

    r2 = client.post(
        "/api/benchmark/run",
        json={
            "model": "Qwen3-0.6B-GGUF",
            "concurrency_levels": [1, 4, 8],
            "parallel_requests": 8,
            "prefix_repeat": 2,
            "demo_mode": True,
        },
    )
    assert r2.status_code == 200
    b = r2.json()
    assert len(b["levels"]) == 3
    assert b["parallel_requests_configured"] == 8
    assert b["parallel_verified"] is True
    assert "x_lemonade_context" in b["markdown_report"]
    assert "parallel.requests=8" in b["markdown_report"]


def test_forge_3d_mcp_and_router_endpoints() -> None:
    r3d = client.post("/api/forge/3d", json={"prompt": "heatsink", "demo_mode": True})
    assert r3d.status_code == 200
    assert r3d.json()["vertices"] == 26

    rmcp = client.post("/api/mcp/rpc", json={"method": "tools/list", "params": {}})
    assert rmcp.status_code == 200
    assert "tools" in rmcp.json().get("result", {})

    rval = client.post(
        "/api/router/validate",
        json={"config": {"routes": [{"model": "Qwen3-0.6B-GGUF", "keywords_any": ["fast"]}]}, "demo_mode": True},
    )
    assert rval.status_code == 200
    assert rval.json()["body"]["valid"] is True
