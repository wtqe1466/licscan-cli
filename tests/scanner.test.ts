import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  extractLicenseField,
  licenseTokens,
  matchDeny,
  scanDirectory,
  toJsonl,
} from "../src/scanner.ts";

test("extracts a string license", () => {
  assert.equal(extractLicenseField({ license: " MIT " }), "MIT");
});

test("extracts a typed license object", () => {
  assert.equal(extractLicenseField({ license: { type: "GPL-3.0-only" } }), "GPL-3.0-only");
});

test("joins the legacy licenses array", () => {
  assert.equal(
    extractLicenseField({ licenses: [{ type: "MIT" }, { type: "Apache-2.0" }] }),
    "MIT OR Apache-2.0",
  );
});

test("returns null when no field is present", () => {
  assert.equal(extractLicenseField({ name: "bare" }), null);
  assert.equal(extractLicenseField("not a manifest"), null);
});

test("splits compound expressions into tokens", () => {
  assert.deepEqual(licenseTokens("(MIT OR GPL-3.0-only)"), ["MIT", "GPL-3.0-only"]);
});

test("matches deny rules on suffixes", () => {
  assert.equal(matchDeny("GPL-3.0-or-later", ["GPL-3.0"]), "GPL-3.0");
  assert.equal(matchDeny("MIT", ["GPL-3.0"]), null);
});

test("scans a tree and reports sorted manifests", () => {
  const root = mkdtempSync(join(tmpdir(), "licscan-"));
  try {
    mkdirSync(join(root, "nested"));
    mkdirSync(join(root, "node_modules"));
    writeFileSync(join(root, "package.json"), JSON.stringify({ name: "alpha", license: "MIT" }));
    writeFileSync(
      join(root, "nested", "package.json"),
      JSON.stringify({ name: "beta", license: "GPL-3.0-only" }),
    );
    writeFileSync(
      join(root, "node_modules", "package.json"),
      JSON.stringify({ name: "skipped", license: "GPL-3.0-only" }),
    );
    const records = scanDirectory(root, ["GPL-3.0"]);
    assert.equal(records.length, 2);
    assert.deepEqual(
      records.map((record) => record.path),
      ["nested/package.json", "package.json"],
    );
    assert.equal(records[0].copyleft, true);
    assert.equal(records[0].matchedDeny, "GPL-3.0");
    assert.equal(records[1].copyleft, false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("serialises records as jsonl", () => {
  const line = toJsonl([
    { path: "package.json", name: "alpha", license: "MIT", copyleft: false, matchedDeny: null },
  ]);
  assert.equal(line.endsWith("\n"), true);
  assert.equal(JSON.parse(line.trim()).license, "MIT");
  assert.equal(toJsonl([]), "");
});
