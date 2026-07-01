# VisionAsk

[English](README.md) | [中文](README.zh.md)

VisionAsk 是一个 MCP Server，提供 `vision_ask` 工具。主模型遇到图片任务时，可以调用 `vision_ask`，把视觉理解委托给 OpenAI-compatible 视觉模型，结果再返回主模型继续推理。

<p align="center">
  <img src="banner.png" alt="VisionAsk Banner" />
</p>

## 安装

```bash
npm install -g visionask
```

安装后直接运行 `visionask`（无参数）即启动 MCP Server（STDIO 传输）。

也可以不全局安装，临时运行：

```bash
npx visionask
```

## CLI

```bash
visionask                       启动 MCP Server

visionask config show           显示当前配置 + API Key 状态
visionask config set key val    写入 config.toml
visionask config unset key      从 config.toml 删除

visionask install opencode      生成 opencode.json
visionask install claude        生成 .mcp.json
visionask install codex         生成 .codex/config.toml
visionask install opencode -g   生成到全局配置目录
```

### config show 输出

```text
  model        = gpt-4o                         (default)
  prompt       = What is in this image?         (default)
  api_base     = (not set)                      (default)

  -> Required API Key: OPENAI_API_KEY (not set)
  -> OpenAI-compatible endpoints can be configured with VISION_API_BASE or api_base.
```

### install 生成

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

配置文件中不写入 API Key。MCP 客户端 spawn `visionask` 子进程时默认继承父进程环境变量。

## 配置优先级

```text
vision_ask(param=...)  >  VISION_* 环境变量  >  config.toml  >  默认值
```

| 键       | 参数       | 环境变量          | Config Key | 默认值                   |
| -------- | ---------- | ----------------- | ---------- | ------------------------ |
| model    | `model`    | `VISION_MODEL`    | `model`    | `gpt-4o`                 |
| prompt   | `prompt`   | `VISION_PROMPT`   | `prompt`   | `What is in this image?` |
| api_base | `api_base` | `VISION_API_BASE` | `api_base` | (空)                     |

配置文件路径为 `~/.config/visionask/config.toml`。

## API Key 与模型服务

VisionAsk 使用官方 OpenAI SDK。默认读取 `OPENAI_API_KEY`，调用官方 OpenAI API。

```bash
export OPENAI_API_KEY="sk-..."
```

如果使用 OpenAI-compatible 服务，配置兼容接口地址和模型名：

```bash
export VISION_API_BASE="https://api.example.com/v1"
export VISION_MODEL="qwen-vl-max"
export OPENAI_API_KEY="provider-key"
```

也可以在每次 `vision_ask` 调用里覆盖 `model`、`api_base` 和 `api_key`。

## `vision_ask` 工具

| 参数       | 类型       | 必填 | 说明                                        |
| ---------- | ---------- | ---- | ------------------------------------------- |
| `images`   | `string[]` | 是   | 图片 URL、data URI 或本地文件路径           |
| `prompt`   | `string`   | 否   | 对视觉模型的提问                            |
| `model`    | `string`   | 否   | OpenAI-compatible 视觉模型名                |
| `api_base` | `string`   | 否   | OpenAI-compatible endpoint 的基础 URL       |
| `api_key`  | `string`   | 否   | API Key，覆盖环境变量                       |

### 每次调用切换 endpoint

```json
{ "images": ["photo.jpg"], "model": "gpt-4o" }
{ "images": ["photo.jpg"], "model": "qwen-vl-max", "api_base": "https://dashscope.aliyuncs.com/compatible-mode/v1" }
{ "images": ["photo.jpg"], "model": "llava", "api_base": "http://localhost:11434/v1", "api_key": "not-needed" }
```

## 开发

```bash
pnpm install
pnpm typecheck
pnpm build
```

在项目目录内开发运行：

```bash
pnpm visionask
```

把当前本地 checkout 暴露为全局 `visionask` 命令：

```bash
pnpm build
pnpm link --global .
```
