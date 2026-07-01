# AGENTS.md

## Purpose

VisionAsk is an MCP Server that provides a `vision_ask` tool. When a non-multimodal LLM encounters an image task, it can call `vision_ask` to delegate visual understanding to a multimodal model. The multimodal result is returned to the main model for continued reasoning.

## Stack

- Python 3.12+ (`.python-version` = 3.12)
- Package manager: `uv` (`uv.lock` present, no pip files)
- Project name in `pyproject.toml`: `visionask`

## Commands

```bash
uv run visionask              # CLI entrypoint (no args = start MCP server)
uv run visionask config show   # show config + API key status
uv run visionask config set    # write config key
uv run visionask install       # generate client config
uv run python -m visionask     # run as module
uv add <package>               # add dependency
uv add --dev <package>         # add dev dependency
uv sync                        # sync venv from lockfile
uv run ruff check              # lint
uv run ruff format             # format
uv run ruff check --fix        # auto-fix lint issues
```

## Architecture

- **`visionask/` package** using `mcp.server.fastmcp.FastMCP`
- **`vision_ask` tool** accepts `images`, optional `prompt`, `model`, `api_base`
- **Delegates to LiteLLM** via `litellm.completion()` which supports any vision-capable provider
- Providers are configured via environment variables, switched per call via the `model` parameter
- Tool returns the multimodal model's text response, errors as plain text

### Files

| File | Purpose |
|------|---------|
| `visionask/__init__.py` | Re-exports `mcp` |
| `visionask/server.py` | FastMCP server + `vision_ask` tool |
| `visionask/config.py` | `~/.config/visionask/config.toml` read/write + priority chain |
| `visionask/cli.py` | Typer CLI: `config` + `install` subcommands, default = run server |

### Config Priority

```
vision_ask(param=...)  >  VISION_* env var  >  config.toml  >  default
```

`config.toml` only stores `model`, `prompt`, `api_base` — never API keys.

## Environment Variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `VISION_MODEL` | `gpt-4o` | Default vision model |
| `VISION_PROMPT` | `"What is in this image?"` | Default prompt when none provided |
| `VISION_API_BASE` | — | Custom base URL for OpenAI-compatible endpoints |

API keys per provider — LiteLLM detects provider from model prefix; set corresponding `*_API_KEY`.
Full list: <https://docs.litellm.ai/docs/providers>

## Switching Providers

Users can switch providers on every MCP tool call without server restart:

```json
// Built-in provider (DeepSeek)
{ "images": ["photo.jpg"], "model": "deepseek/deepseek-chat" }

// Custom OpenAI-compatible endpoint
{
  "images": ["photo.jpg"],
  "model": "openai/qwen-vl",
  "api_key": "sk-xxx",
  "api_base": "http://localhost:8000/v1"
}

// Local Ollama
{ "images": ["photo.jpg"], "model": "ollama/llava" }
```

## Conventions

- Use `uv` for all package operations, never `pip`
- All logging goes to **stderr** (STDIO transport forbids stdout output)
- Run `uv run ruff check && uv run ruff format --check` before committing

@RTK.md
