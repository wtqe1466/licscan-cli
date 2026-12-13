#!/usr/bin/env node
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { scanDirectory, toJsonl } from "./scanner.ts";
import type { LicenseRecord } from "./scanner.ts";

export interface Options {
  root: string;
  deny: string[];
  jsonl: boolean;
  help: boolean;
}

export const DEFAULT_DENY = ["GPL-3.0", "GPL-2.0", "AGPL-3.0", "SSPL-1.0"];

const USAGE = [
  "usage: licscan [root] [--deny ID]... [--jsonl]",
  "",
  "  root        directory to scan (default: .)",
  "  --deny ID   add a copyleft identifier to the deny list (repeatable)",
  "  --jsonl     emit one JSON object per manifest instead of text lines",
].join("\n");

export function parseArgs(argv: readonly string[]): Options {
  const options: Options = { root: ".", deny: [], jsonl: false, help: false };
  let positional = 0;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--jsonl") {
      options.jsonl = true;
      continue;
    }
    if (arg === "--help" || arg === "-h") {
      options.help = true;
      continue;
    }
    if (arg === "--deny") {
      const value = argv[index + 1];
      if (!value) throw new Error("--deny needs an identifier");
      options.deny.push(value);
      index += 1;
      continue;
    }
    if (arg === "--root") {
      const value = argv[index + 1];
      if (!value) throw new Error("--root needs a path");
      options.root = value;
      index += 1;
      continue;
    }
    if (arg.startsWith("-")) throw new Error(`unknown flag: ${arg}`);
    if (positional > 0) throw new Error(`unexpected argument: ${arg}`);
    options.root = arg;
    positional += 1;
  }
  return options;
}

export function formatText(records: readonly LicenseRecord[]): string {
  return records
    .map((record) => {
      const flag = record.copyleft ? "deny" : "ok";
      const license = record.license ?? "missing";
      return `${flag}\t${license}\t${record.path}`;
    })
    .join("\n");
}

export function run(argv: readonly string[]): number {
  let options: Options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
  if (options.help) {
    console.log(USAGE);
    return 0;
  }
  const deny = options.deny.length > 0 ? options.deny : DEFAULT_DENY;
  const root = resolve(options.root);
  let records: LicenseRecord[];
  try {
    records = scanDirectory(root, deny);
  } catch (error) {
    console.error(`cannot scan ${root}: ${(error as Error).message}`);
    return 2;
  }
  const output = options.jsonl ? toJsonl(records) : formatText(records);
  if (output.length > 0) console.log(output);
  const flagged = records.filter((record) => record.copyleft);
  if (flagged.length > 0) {
    console.error(`${flagged.length} of ${records.length} manifests matched a deny rule`);
    return 1;
  }
  return 0;
}

const invoked = process.argv[1] ? pathToFileURL(process.argv[1]).href === import.meta.url : false;
if (invoked) process.exitCode = run(process.argv.slice(2));
