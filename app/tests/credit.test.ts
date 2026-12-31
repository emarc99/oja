import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  CREDIT_LADDER,
  FEE_BPS,
  MAX_ADVANCE_SHARE,
  MIN_PAYERS,
  MIN_SALES,
  REPAY_BPS,
} from "../lib/credit";

function readRustU64(source: string, name: string): number {
  const match = source.match(new RegExp(`pub const ${name}:\\s*u(?:16|32|64)\\s*=\\s*([0-9_]+);`));
  assert.ok(match, `Expected constant ${name} in programs/oja/src/constants.rs`);
  return Number(match[1].replaceAll("_", ""));
}

describe("Frontend credit policy parity with on-chain Rust constants", () => {
  const constantsPath = path.resolve(process.cwd(), "..", "programs", "oja", "src", "constants.rs");
  const rustConstants = readFileSync(constantsPath, "utf8");

  it("matches sales, unique payers, and volume share thresholds", () => {
    const bps = readRustU64(rustConstants, "BPS");
    const maxAdvanceBps = readRustU64(rustConstants, "MAX_ADVANCE_BPS_OF_VOLUME");

    assert.equal(MIN_SALES, readRustU64(rustConstants, "MIN_SALES_FOR_ADVANCE"));
    assert.equal(MIN_PAYERS, readRustU64(rustConstants, "MIN_UNIQUE_PAYERS_FOR_ADVANCE"));
    assert.equal(MAX_ADVANCE_SHARE, maxAdvanceBps / bps);
  });

  it("matches the credit ladder and stays within on-chain fee and repayment bounds", () => {
    const ladderMatch = rustConstants.match(/pub const CREDIT_LADDER:\s*\[u64;\s*\d+\]\s*=\s*\[([^\]]+)\];/);
    assert.ok(ladderMatch, "Expected CREDIT_LADDER in programs/oja/src/constants.rs");
    const rustLadder = ladderMatch[1]
      .split(",")
      .map((s) => Number(s.trim().replaceAll("_", "")));

    assert.deepEqual(CREDIT_LADDER, rustLadder);

    const minRepayBps = readRustU64(rustConstants, "MIN_REPAY_BPS");
    const maxRepayBps = readRustU64(rustConstants, "MAX_REPAY_BPS");
    const maxFeeBps = readRustU64(rustConstants, "MAX_FEE_BPS");

    assert.ok(REPAY_BPS >= minRepayBps && REPAY_BPS <= maxRepayBps);
    assert.ok(FEE_BPS >= 0 && FEE_BPS <= maxFeeBps);
  });
});
