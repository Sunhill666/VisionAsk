#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { Command } from "commander";

import { saveConfig, showConfig, unsetConfig } from "./config.js";
import { runServer } from "./server.js";

const OPENCODE_JSON = JSON.stringify(
  {
    $schema: "https://opencode.ai/config.json",
    mcp: {
      "vision-ask": {
        type: "local",
        command: ["visionask"],
      },
    },
  },
  null,
  2,
);

const CLAUDE_JSON = JSON.stringify(
  {
    mcpServers: {
      "vision-ask": {
        type: "stdio",
        command: "visionask",
      },
    },
  },
  null,
  2,
);

const CODEX_TOML = `[mcp_servers.vision-ask]
command = "visionask"
`;

function cwd(): string {
  return process.env.PWD || process.cwd();
}

async function writeIfOk(path: string, content: string): Promise<void> {
  if (existsSync(path)) {
    console.log(`  ${path} already exists, skipping`);
    return;
  }
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, "utf8");
  console.log(`  Created ${path}`);
}

async function main(): Promise<void> {
  const program = new Command();
  program
    .name("visionask")
    .description("MCP server that delegates image understanding to OpenAI-compatible vision models")
    .action(async () => {
      await runServer();
    });

  const config = program.command("config").description("Manage config.toml (~/.config/visionask/config.toml)");
  config
    .command("show")
    .description("Show effective config and API key status")
    .action(async () => {
      console.log(await showConfig());
    });
  config
    .command("set")
    .description("Write a config value")
    .argument("<key>")
    .argument("<value>")
    .action(async (key: string, value: string) => {
      await saveConfig(key, value);
      console.log(`  ${key} = "${value}"`);
    });
  config
    .command("unset")
    .description("Remove a config value")
    .argument("<key>")
    .action(async (key: string) => {
      await unsetConfig(key);
      console.log(`  ${key} unset`);
    });

  const install = program.command("install").description("Generate MCP client config file for current project");
  install
    .command("opencode")
    .option("-g, --global", "Generate in the global config directory")
    .action(async (options: { global?: boolean }) => {
      const path = options.global
        ? join(homedir(), ".config", "opencode", "opencode.json")
        : join(cwd(), "opencode.json");
      await writeIfOk(path, OPENCODE_JSON);
    });
  install
    .command("claude")
    .option("-g, --global", "Generate in the global config directory")
    .action(async (options: { global?: boolean }) => {
      const path = options.global ? join(homedir(), ".claude.json") : join(cwd(), ".mcp.json");
      await writeIfOk(path, CLAUDE_JSON);
    });
  install
    .command("codex")
    .option("-g, --global", "Generate in the global config directory")
    .action(async (options: { global?: boolean }) => {
      const path = options.global ? join(homedir(), ".codex", "config.toml") : join(cwd(), ".codex", "config.toml");
      await writeIfOk(path, CODEX_TOML);
    });

  await program.parseAsync(process.argv);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
