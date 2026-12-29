from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field


class LemonadeContext(BaseModel):
    """Exact schema for Lemonade v2026.52.0 x_lemonade_context response extension."""

    slot_id: int | None = None
    last_prompt_tokens: int = 0
    evaluated_prompt_tokens: int = 0
    cached_prompt_tokens: int = 0
    uncached_prompt_tokens: int = 0
    capacity_tokens: int = 0
    retained_context_tokens: int = 0

    @property
    def kv_cache_hit_rate(self) -> float:
        denom = self.cached_prompt_tokens + self.uncached_prompt_tokens
        if denom <= 0:
            denom = self.last_prompt_tokens
        if denom <= 0:
            return 0.0
        return round((self.cached_prompt_tokens / denom) * 100.0, 2)

    @property
    def context_utilization_pct(self) -> float:
        if self.capacity_tokens <= 0:
            return 0.0
        return round((self.retained_context_tokens / self.capacity_tokens) * 100.0, 2)


class ExtractedMediaItem(BaseModel):
    kind: Literal["image", "audio"]
    mime_type: str
    data_uri: str
    label: str = ""


class ChatMessage(BaseModel):
    role: Literal["system", "user", "assistant", "tool"]
    content: str
    tool_call_id: str | None = None
    name: str | None = None


class OmniChatRequest(BaseModel):
    model: str = "LMX-Omni-5.5B-Lite"
    messages: list[ChatMessage]
    reasoning_effort: str | None = None
    enable_thinking: bool | None = None
    temperature: float = 0.7
    max_tokens: int = 1024
    enable_client_tools: bool = True
    route_trace: bool = False
    demo_mode: bool = False


class ToolExecutionRecord(BaseModel):
    tool_name: str
    arguments: dict[str, Any]
    result: dict[str, Any]
    origin: Literal["client_merged", "omni_server"] = "client_merged"
    duration_ms: float = 0.0


class OmniChatResponse(BaseModel):
    mode: Literal["live", "replay"]
    model: str
    content: str
    clean_text: str
    reasoning_content: str | None = None
    media: list[ExtractedMediaItem] = Field(default_factory=list)
    tool_executions: list[ToolExecutionRecord] = Field(default_factory=list)
    x_lemonade_context: LemonadeContext | None = None
    x_lemonade_route: dict[str, Any] | None = None
    usage: dict[str, Any] = Field(default_factory=dict)
    timings: dict[str, Any] = Field(default_factory=dict)
    latency_ms: float = 0.0
    kv_cache_hit_rate: float = 0.0
    context_utilization_pct: float = 0.0


class ParallelSlotPrompt(BaseModel):
    label: str
    prompt: str
    reasoning_effort: str | None = None


class ParallelArenaRequest(BaseModel):
    model: str = "Qwen3-0.6B-GGUF"
    shared_system_prompt: str = (
        "You are an expert local AI systems engineer analyzing AMD Ryzen + Radeon + Lemonade v2026.52.0 "
        "workloads. Respond concisely with concrete technical insights and bullet points."
    )
    slots: list[ParallelSlotPrompt] = Field(default_factory=list)
    concurrency: int = Field(default=4, ge=1, le=8)
    max_tokens: int = Field(default=192, ge=16, le=2048)
    temperature: float = 0.4
    warm_prefix_first: bool = True
    demo_mode: bool = False


class ParallelSlotResult(BaseModel):
    index: int
    label: str
    slot_id: int | None = None
    status: Literal["ok", "error"] = "ok"
    content: str = ""
    error: str | None = None
    latency_ms: float = 0.0
    tokens_generated: int = 0
    tokens_per_second: float = 0.0
    prompt_per_second: float = 0.0
    cached_prompt_tokens: int = 0
    uncached_prompt_tokens: int = 0
    kv_cache_hit_rate: float = 0.0
    capacity_tokens: int = 0
    retained_context_tokens: int = 0


class ParallelArenaResponse(BaseModel):
    mode: Literal["live", "replay"]
    model: str
    concurrency: int
    warm_prefix_first: bool
    wall_time_ms: float
    aggregate_tokens_per_second: float
    mean_kv_cache_hit_rate: float
    distinct_slot_ids: list[int]
    results: list[ParallelSlotResult]


class ReasoningSweepRequest(BaseModel):
    model: str = "Qwen3-0.6B-GGUF"
    prompt: str = (
        "Design an optimal KV-cache eviction policy for an 8-slot local LLM server running on a 16GB VRAM "
        "AMD Radeon RX 6950 XT. Give exact memory math for FP16 vs Q8_0 KV cache."
    )
    efforts: list[str] = Field(default_factory=lambda: ["off", "low", "medium", "high"])
    max_tokens: int = 384
    demo_mode: bool = False


class ReasoningSweepItem(BaseModel):
    effort: str
    latency_ms: float
    tokens_generated: int
    tokens_per_second: float
    reasoning_chars: int
    answer_chars: int
    preview: str
    x_lemonade_context: LemonadeContext | None = None
    status: Literal["ok", "error"] = "ok"
    error: str | None = None


class ReasoningSweepResponse(BaseModel):
    mode: Literal["live", "replay"]
    model: str
    prompt: str
    items: list[ReasoningSweepItem]


class BenchmarkSuiteRequest(BaseModel):
    model: str = "Qwen3-0.6B-GGUF"
    concurrency_levels: list[int] = Field(default_factory=lambda: [1, 2, 4, 8])
    max_tokens: int = 128
    parallel_requests: int | None = Field(default=None, ge=1, le=8)
    prefix_repeat: int = Field(default=1, ge=1, le=64)
    demo_mode: bool = False


class BenchmarkLevelResult(BaseModel):
    concurrency: int
    wall_time_ms: float
    aggregate_tok_s: float
    mean_slot_tok_s: float
    speedup_vs_1: float
    cold_kv_hit_pct: float
    warm_kv_hit_pct: float
    distinct_slots: int
    prompt_tokens: int = 0
    capacity_tokens: int = 0


class BenchmarkSuiteResponse(BaseModel):
    mode: Literal["live", "replay"]
    timestamp_utc: str
    lemonade_version: str
    model: str
    parallel_requests_configured: int | None = None
    parallel_verified: bool | None = None
    hardware_summary: dict[str, Any]
    levels: list[BenchmarkLevelResult]
    markdown_report: str


class ModelActionRequest(BaseModel):
    model_name: str
    ctx_size: int | None = None
    parallel_requests: int | None = Field(default=None, ge=1, le=8)


class ImageGenRequest(BaseModel):
    model: str = "SDXL-Turbo"
    prompt: str
    size: str = "512x512"
    steps: int = 4
    demo_mode: bool = False


class SpeechGenRequest(BaseModel):
    model: str = "kokoro-v1"
    input: str
    voice: str = "af_heart"
    demo_mode: bool = False


class AudioGenRequest(BaseModel):
    model: str = "ACE-Step"
    prompt: str
    duration: float = 8.0
    demo_mode: bool = False


class VideoGenRequest(BaseModel):
    model: str = "Wan2.2-TI2V-5B-GGUF"
    prompt: str
    duration: float = 2.0
    fps: int = 16
    demo_mode: bool = False


class Mesh3DGenRequest(BaseModel):
    model: str = "Hunyuan3D-2.1"
    prompt: str = "Low-poly futuristic AMD Radeon cyber-cube heatsink sculpture"
    image_base64: str | None = None
    output_format: Literal["obj", "stl"] = "obj"
    demo_mode: bool = False


class McpCallRequest(BaseModel):
    method: str = "tools/list"
    params: dict[str, Any] = Field(default_factory=dict)


class RouterValidateRequest(BaseModel):
    config: dict[str, Any]
    demo_mode: bool = False
