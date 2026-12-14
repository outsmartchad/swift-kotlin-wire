#!/usr/bin/env node
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKWIRE = path.join(ROOT, "bin", "skwire.mjs");
const L10N = path.join(ROOT, "bin", "l10n.mjs");
const EXAMPLE_DIR = path.join(ROOT, "examples", "arena-contract");
const WIRE_CFG = path.join(EXAMPLE_DIR, "wire.config.json");
const L10N_CFG = path.join(EXAMPLE_DIR, "l10n.catalog.json");

function runNode(script, args) {
  return spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
}

console.log("1. Testing skwire generate + check on examples/arena-contract...");
let res = runNode(SKWIRE, ["generate", WIRE_CFG]);
assert.equal(res.status, 0, res.stderr || res.stdout);

res = runNode(SKWIRE, ["check", WIRE_CFG]);
assert.equal(res.status, 0, res.stderr || res.stdout);
assert.match(res.stdout, /skwire check PASSED/);

console.log("2. Testing skwire drift detection in temp dir...");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "skwire-test-"));
try {
  res = runNode(SKWIRE, ["generate", WIRE_CFG, "--out", tmp]);
  assert.equal(res.status, 0, res.stderr);
  const ktFile = path.join(tmp, "kotlin", "WireContract.kt");
  fs.appendFileSync(ktFile, "\n// manual drift\n");
  res = runNode(SKWIRE, ["check", WIRE_CFG, "--out", tmp]);
  assert.notEqual(res.status, 0, "Expected skwire check to fail on drifted file");
  assert.match(res.stderr, /DRIFT:/);

  const ktContent = fs.readFileSync(ktFile, "utf8");
  assert.match(ktContent, /@get:WirePropertyName\("isVerified"\)/);
  assert.match(ktContent, /fun toCreateMap\(\): Map<String, Any>/);

  console.log("3. Testing l10n generate + check (7 languages)...");
  res = runNode(L10N, ["generate", L10N_CFG]);
  assert.equal(res.status, 0, res.stderr || res.stdout);

  res = runNode(L10N, ["check", L10N_CFG]);
  assert.equal(res.status, 0, res.stderr || res.stdout);
  assert.match(res.stdout, /l10n check PASSED: 3 keys x 7 locales/);

  // Verify positional Android format specifiers
  const hkXml = fs.readFileSync(
    path.join(EXAMPLE_DIR, "generated", "android-res", "values-zh-rHK", "strings.xml"),
    "utf8"
  );
  assert.match(hkXml, /%1\$d.*%2\$d/);
  assert.match(hkXml, /%1\$s.*%2\$d/);

  console.log("4. Testing l10n rejection of missing locale and placeholder mismatch...");
  const badCatalog = JSON.parse(fs.readFileSync(L10N_CFG, "utf8"));
  delete badCatalog.entries[0].values["th"];
  badCatalog.entries[1].values["ja"] = "missing placeholder here";
  const badPath = path.join(tmp, "bad-l10n.json");
  fs.writeFileSync(badPath, JSON.stringify(badCatalog));
  res = runNode(L10N, ["generate", badPath, "--swift", path.join(tmp, "L.swift"), "--android-res", path.join(tmp, "res")]);
  assert.notEqual(res.status, 0, "Expected l10n validation to reject broken catalog");
  assert.match(res.stderr, /missing non-empty translation for locale "th"/);
  assert.match(res.stderr, /missing required placeholder \{count\}/);

  console.log("5. Verifying generated Swift files with swiftc -typecheck (if installed)...");
  const swiftCheck = spawnSync("swiftc", ["--version"], { encoding: "utf8" });
  if (swiftCheck.status === 0) {
    const wireSwift = path.join(EXAMPLE_DIR, "generated", "swift", "WireContract.swift");
    const lSwift = path.join(EXAMPLE_DIR, "generated", "swift", "L.swift");
    execFileSync("swiftc", ["-typecheck", wireSwift, lSwift], { stdio: "inherit" });
    console.log("   swiftc -typecheck PASSED on WireContract.swift + L.swift!");
  } else {
    console.log("   swiftc not present in environment; skipped Swift compiler typecheck.");
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log("\nALL TESTS PASSED!");
