# VisionAsk

[English](README.md) | [中文](README.zh.md)

VisionAsk is an MCP server that provides a `vision_ask` tool. When a non-multimodal LLM encounters an image task, it can call `vision_ask` to delegate visual understanding to an OpenAI-compatible vision model. The model's result is returned to the main model for continued reasoning.

<p align="center">
  <img src="banner.png" alt="VisionAsk Banner" />
</p>

## Installation

```bash
npm install -g visionask
```

After installation, running `visionask` with no arguments starts the MCP server on STDIO.

You can also run it without installing globally:

```bash
npx visionask
```

## CLI

```bash
visionask                        Start the MCP server

visionask config show            Show effective config + API key status
visionask config set key val     Write key to config.toml
visionask config unset key       Remove key from config.toml

visionask install opencode       Generate opencode.json in current directory
visionask install claude         Generate .mcp.json
visionask install codex          Generate .codex/config.toml
visionask install opencode -g    Generate in global config directory instead
```

### config show output

```text
  model        = gpt-4o                         (default)
  prompt       = What is in this image?         (default)
  api_base     = (not set)                      (default)

  -> Required API Key: OPENAI_API_KEY (not set)
  -> OpenAI-compatible endpoints can be configured with VISION_API_BASE or api_base.
```

### install generates

```json
// opencode.json
{ "mcp": { "vision-ask": { "type": "local", "command": ["visionask"] } } }

// .mcp.json
{ "mcpServers": { "vision-ask": { "type": "stdio", "command": "visionask" } } }
```

```toml
# .codex/config.toml
[mcp_servers.vision-ask]
command = "visionask"
```

No API keys are written to config files. MCP clients spawn `visionask` as a child process, which inherits the parent's environment variables by default.

## Configuration Priority

```text
vision_ask(param=...)  >  VISION_* env var  >  config.toml  >  default
```

| Key      | Parameter  | Env Variable      | Config Key | Default                  |
| -------- | ---------- | ----------------- | ---------- | ------------------------ |
| model    | `model`    | `VISION_MODEL`    | `model`    | `gpt-4o`                 |
| prompt   | `prompt`   | `VISION_PROMPT`   | `prompt`   | `What is in this image?` |
| api_base | `api_base` | `VISION_API_BASE` | `api_base` | (empty)                  |

The config file is stored at `~/.config/visionask/config.toml`.

## API Keys and Providers

VisionAsk uses the official OpenAI SDK. By default it reads `OPENAI_API_KEY` and calls the official OpenAI API.

```bash
export OPENAI_API_KEY="sk-..."
```

For OpenAI-compatible providers, set a compatible base URL and model name:

```bash
export VISION_API_BASE="https://api.example.com/v1"
export VISION_MODEL="qwen-vl-max"
export OPENAI_API_KEY="provider-key"
```

You can also override `model`, `api_base`, and `api_key` per `vision_ask` call.

## `vision_ask` Tool

| Parameter  | Type       | Required | Description                                     |
| ---------- | ---------- | -------- | ----------------------------------------------- |
| `images`   | `string[]` | Yes      | Image URLs, data URIs, or local file paths      |
| `prompt`   | `string`   | No       | Question for the vision model                   |
| `model`    | `string`   | No       | OpenAI-compatible vision model name             |
| `api_base` | `string`   | No       | Custom base URL for OpenAI-compatible endpoints |
| `api_key`  | `string`   | No       | API key for the provider; overrides env         |

### Switching endpoints per call

```json
{ "images": ["photo.jpg"], "model": "gpt-4o" }
{ "images": ["photo.jpg"], "model": "qwen-vl-max", "api_base": "https://dashscope.aliyuncs.com/compatible-mode/v1" }
{ "images": ["photo.jpg"], "model": "llava", "api_base": "http://localhost:11434/v1", "api_key": "not-needed" }
```

## Development

```bash
pnpm install
pnpm typecheck
pnpm build
```

Run from the project directory during development:

```bash
pnpm visionask
```

Expose the local checkout as a global `visionask` command:

```bash
pnpm build
pnpm link --global .
```
