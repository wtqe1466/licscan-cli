import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

export interface LicenseRecord {
  path: string;
  name: string | null;
  license: string | null;
  copyleft: boolean;
  matchedDeny: string | null;
}

const MANIFESTS = new Set(["package.json", "composer.json"]);
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "coverage"]);

export function normalizeLicense(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

function readTypeField(value: unknown): string | null {
  if (typeof value === "string") return normalizeLicense(value);
  if (value && typeof value === "object") {
    const type = (value as Record<string, unknown>)["type"];
    if (typeof type === "string") return normalizeLicense(type);
  }
  return null;
}

export function extractLicenseField(manifest: unknown): string | null {
  if (!manifest || typeof manifest !== "object") return null;
  const record = manifest as Record<string, unknown>;
  const direct = readTypeField(record["license"]);
  if (direct) return direct;
  const legacy = record["licenses"];
  if (!Array.isArray(legacy)) return null;
  const parts: string[] = [];
  for (const entry of legacy) {
    const value = readTypeField(entry);
    if (value) parts.push(value);
  }
  return parts.length > 0 ? parts.join(" OR ") : null;
}

export function licenseTokens(expression: string): string[] {
  const parts = expression.split(/\s+(?:OR|AND|WITH)\s+/i);
  const tokens: string[] = [];
  for (const part of parts) {
    for (const piece of part.split("/")) {
      const token = piece.replace(/[()]/g, "").trim();
      if (token.length > 0) tokens.push(token);
    }
  }
  return tokens;
}

export function matchDeny(expression: string, deny: readonly string[]): string | null {
  const tokens = licenseTokens(expression).map((token) => token.toLowerCase());
  for (const rule of deny) {
    const needle = rule.trim().toLowerCase();
    if (needle.length === 0) continue;
    for (const token of tokens) {
      if (token === needle || token.startsWith(`${needle}-`) || token.startsWith(`${needle}+`)) {
        return rule;
      }
    }
  }
  return null;
}

function readManifest(path: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export function scanDirectory(root: string, deny: readonly string[]): LicenseRecord[] {
  const records: LicenseRecord[] = [];
  const visit = (dir: string): void => {
    const entries = readdirSync(dir, { withFileTypes: true });
    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) visit(join(dir, entry.name));
        continue;
      }
      if (!entry.isFile() || !MANIFESTS.has(entry.name)) continue;
      const path = join(dir, entry.name);
      const manifest = readManifest(path);
      const license = manifest ? extractLicenseField(manifest) : null;
      const matched = license ? matchDeny(license, deny) : null;
      const name = manifest && typeof manifest["name"] === "string" ? manifest["name"] : null;
      records.push({
        path: relative(root, path),
        name,
        license,
        copyleft: matched !== null,
        matchedDeny: matched,
      });
    }
  };
  visit(root);
  return records;
}

export function toJsonl(records: readonly LicenseRecord[]): string {
  const lines = records.map((record) => JSON.stringify(record));
  return lines.length > 0 ? `${lines.join("\n")}\n` : "";
}
