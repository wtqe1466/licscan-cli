import { test } from "node:test";
import assert from "node:assert/strict";
import { matchDeny } from "../src/scanner.ts";

test("matches identifiers inside OR expressions", () => {
  assert.equal(matchDeny("MIT OR AGPL-3.0-only", ["AGPL-3.0"]), "AGPL-3.0");
});

test("ignores deny rules that only share a prefix", () => {
  assert.equal(matchDeny("LGPL-2.1-only", ["GPL-2.0"]), null);
});

test("reports the first matching rule", () => {
  assert.equal(matchDeny("GPL-2.0-only", ["MIT", "GPL-2.0"]), "GPL-2.0");
});
