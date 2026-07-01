import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import { parse } from "smol-toml";

export const CONFIG_DIR = join(homedir(), ".config", "visionask");
export const CONFIG_FILE = join(CONFIG_DIR, "config.toml");

export const DEFAULTS = {
  model: "gpt-4o",
  prompt: "What is in this image?",
  api_base: "",
} as const;

type ConfigKey = keyof typeof DEFAULTS;
type ConfigMap = Record<ConfigKey, string>;

const ENV_MAP: Record<ConfigKey, string> = {
  model: "VISION_MODEL",
  prompt: "VISION_PROMPT",
  api_base: "VISION_API_BASE",
};

function isConfigKey(key: string): key is ConfigKey {
  return Object.hasOwn(DEFAULTS, key);
}

async function readRawConfig(): Promise<Record<string, unknown>> {
  try {
    const text = await readFile(CONFIG_FILE, "utf8");
    return parse(text) as Record<string, unknown>;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      return {};
    }
    console.error(`Failed to read config file ${CONFIG_FILE}:`, error);
    return {};
  }
}

function defaultSection(raw: Record<string, unknown>): Record<string, unknown> {
  const section = raw.default;
  return section && typeof section === "object" && !Array.isArray(section)
    ? (section as Record<string, unknown>)
    : {};
}

function valueFromSection(section: Record<string, unknown>, key: ConfigKey, fallback: string): string {
  const value = section[key];
  return typeof value === "string" && value ? value : fallback;
}

function rawValueFromSection(section: Record<string, unknown>, key: ConfigKey): string {
  const value = section[key];
  return typeof value === "string" ? value : "";
}

export async function loadConfig(): Promise<ConfigMap> {
  const section = defaultSection(await readRawConfig());
  return {
    model: valueFromSection(section, "model", DEFAULTS.model),
    prompt: valueFromSection(section, "prompt", DEFAULTS.prompt),
    api_base: valueFromSection(section, "api_base", DEFAULTS.api_base),
  };
}

async function rawConfig(): Promise<ConfigMap> {
  const section = defaultSection(await readRawConfig());
  return {
    model: rawValueFromSection(section, "model"),
    prompt: rawValueFromSection(section, "prompt"),
    api_base: rawValueFromSection(section, "api_base"),
  };
}

function encodeTomlString(value: string): string {
  return JSON.stringify(value);
}

function renderConfig(section: Partial<ConfigMap>): string {
  const keys = Object.keys(DEFAULTS) as ConfigKey[];
  if (!keys.some((key) => section[key])) {
    return "";
  }

  const lines = ["[default]"];
  for (const key of keys) {
    const value = section[key] ?? "";
    if (value) {
      lines.push(`${key} = ${encodeTomlString(value)}`);
    }
  }
  return `${lines.join("\n")}\n`;
}

export async function saveConfig(key: string, value: string): Promise<void> {
  if (!isConfigKey(key)) {
    throw new Error(`Unknown config key: ${key}`);
  }

  const section = await rawConfig();
  section[key] = value;
  await mkdir(CONFIG_DIR, { recursive: true });
  await writeFile(CONFIG_FILE, renderConfig(section), "utf8");
}

export async function unsetConfig(key: string): Promise<void> {
  if (!isConfigKey(key)) {
    throw new Error(`Unknown config key: ${key}`);
  }

  const section = await rawConfig();
  section[key] = "";
  const content = renderConfig(section);

  if (content) {
    await mkdir(CONFIG_DIR, { recursive: true });
    await writeFile(CONFIG_FILE, content, "utf8");
    return;
  }

  await rm(CONFIG_FILE, { force: true });
}

export async function getEffective(key: ConfigKey, explicitValue?: string | null): Promise<string | null> {
  if (explicitValue !== undefined && explicitValue !== null) {
    return explicitValue;
  }

  const envKey = ENV_MAP[key];
  const envValue = process.env[envKey];
  if (envValue) {
    return envValue;
  }

  const config = await loadConfig();
  const value = config[key] ?? DEFAULTS[key];
  return value || null;
}

export async function showConfig(): Promise<string> {
  const raw = await rawConfig();
  const lines: string[] = [];

  for (const key of Object.keys(DEFAULTS) as ConfigKey[]) {
    const value = await getEffective(key);
    let source = "default";
    if (process.env[ENV_MAP[key]]) {
      source = "env";
    } else if (raw[key]) {
      source = "config";
    }
    lines.push(`  ${key.padEnd(12)} = ${(value || "(not set)").padEnd(30)} (${source})`);
  }

  const status = process.env.OPENAI_API_KEY ? "set" : "not set";
  lines.push("");
  lines.push(`  -> Required API Key: OPENAI_API_KEY (${status})`);
  lines.push("  -> OpenAI-compatible endpoints can be configured with VISION_API_BASE or api_base.");
  return lines.join("\n");
}
