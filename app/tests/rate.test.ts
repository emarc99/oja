import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { rateChecks, type Rate } from "../lib/rate";

describe("FX and Pyth rateChecks", () => {
  it("passes both checks when two FX sources agree within 3% and Pyth USDC/USD is present", () => {
    const rate: Rate = {
      ngnPerUsd: 1550,
      usdcUsd: 0.9998,
      ngnPerUsdc: 1550 * 0.9998,
      sources: ["ExchangeRate-API", "currency-api"],
      spread: 0.008,
    };

    const [fxCheck, pythCheck] = rateChecks(rate);
    assert.equal(fxCheck.ok, true);
    assert.match(fxCheck.label, /median of ExchangeRate-API and currency-api/);
    assert.equal(pythCheck.ok, true);
    assert.match(pythCheck.label, /\$0\.9998 from Pyth on Solana/);
  });

  it("flags single-source FX quotes as degraded", () => {
    const rate: Rate = {
      ngnPerUsd: 1560,
      usdcUsd: 1.0,
      ngnPerUsdc: 1560,
      sources: ["ExchangeRate-API"],
      spread: 0,
    };

    const [fxCheck, pythCheck] = rateChecks(rate);
    assert.equal(fxCheck.ok, false);
    assert.match(fxCheck.label, /from ExchangeRate-API only/);
    assert.equal(pythCheck.ok, true);
  });

  it("flags wide FX spread (>3%) and missing Pyth feed", () => {
    const rate: Rate = {
      ngnPerUsd: 1600,
      usdcUsd: null,
      ngnPerUsdc: 1600,
      sources: ["ExchangeRate-API", "currency-api"],
      spread: 0.055,
    };

    const [fxCheck, pythCheck] = rateChecks(rate);
    assert.equal(fxCheck.ok, false);
    assert.match(fxCheck.label, /sources differ by 5\.5%/);
    assert.equal(pythCheck.ok, false);
    assert.match(pythCheck.label, /Pyth USDC price unavailable; assumed \$1\.00/);
  });
});
