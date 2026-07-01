import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { lookup } from "mime-types";
import OpenAI from "openai";
import { z } from "zod";

import { getEffective } from "./config.js";

const REMOTE_IMAGE_RE = /^(https?:\/\/|data:)/;

export const mcp = new McpServer({
  name: "vision-ask",
  version: "0.1.0",
});

async function imageToDataUrl(path: string): Promise<string> {
  const resolvedPath = resolve(path.replace(/^~(?=$|\/|\\)/, process.env.HOME ?? "~"));
  const data = await readFile(resolvedPath);
  const guessedType = lookup(resolvedPath);
  const mimeType = guessedType && guessedType.startsWith("image/") ? guessedType : "image/png";
  return `data:${mimeType};base64,${data.toString("base64")}`;
}

async function buildContentBlocks(prompt: string, images: string[]) {
  const blocks: Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  > = [{ type: "text", text: prompt }];

  for (const image of images) {
    const url = REMOTE_IMAGE_RE.test(image) ? image : await imageToDataUrl(image);
    blocks.push({ type: "image_url", image_url: { url } });
  }

  return blocks;
}

export async function visionAsk(args: {
  images: string[];
  prompt?: string | null;
  model?: string | null;
  api_base?: string | null;
  api_key?: string | null;
}): Promise<string> {
  if (!args.images.length) {
    return "Error: at least one image is required.";
  }

  const model = await getEffective("model", args.model);
  const prompt = await getEffective("prompt", args.prompt);
  const apiBase = await getEffective("api_base", args.api_base);

  if (!model) {
    return "Error: model is not configured.";
  }
  if (!prompt) {
    return "Error: prompt is not configured.";
  }

  console.error(`vision_ask: model=${model}, images=${args.images.length}, api_base=${apiBase ?? ""}`);

  try {
    const client = new OpenAI({
      apiKey: args.api_key || process.env.OPENAI_API_KEY || "not-needed",
      baseURL: apiBase || undefined,
    });
    const content = await buildContentBlocks(prompt, args.images);
    const response = await client.chat.completions.create({
      model,
      messages: [{ role: "user", content }],
    });
    return response.choices[0]?.message?.content ?? "";
  } catch (error) {
    console.error("vision_ask failed:", error);
    const message = error instanceof Error ? error.message : String(error);
    return `Error calling vision model: ${message}`;
  }
}

mcp.registerTool(
  "vision_ask",
  {
    description:
      "Ask an OpenAI-compatible vision model about one or more images. Accepts image URLs, data URIs, or local file paths.",
    inputSchema: {
      images: z.array(z.string()).describe("One or more image URLs, data URIs, or local file paths."),
      prompt: z.string().optional().describe("Question or instruction for the vision model."),
      model: z.string().optional().describe("OpenAI-compatible vision model name."),
      api_base: z.string().optional().describe("Custom base URL for OpenAI-compatible endpoints."),
      api_key: z.string().optional().describe("API key for the provider; overrides OPENAI_API_KEY."),
    },
  },
  async (args) => ({
    content: [
      {
        type: "text",
        text: await visionAsk(args),
      },
    ],
  }),
);

export async function runServer(): Promise<void> {
  const transport = new StdioServerTransport();
  await mcp.connect(transport);
}
