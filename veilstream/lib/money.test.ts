import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_ELAPSED,
  MAX_RATE,
  SECONDS_PER_MONTH,
  estimateAccrued,
  formatTokenAmount,
  monthlySalaryToRate,
} from "./money";

describe("monthlySalaryToRate", () => {
  it("divides an exact monthly salary cleanly with zero remainder", () => {
    const result = monthlySalaryToRate("2592000");
    assert.equal(result.rate, 1_000_000n);
    assert.equal(result.inputMonthlyUnits, 2_592_000_000_000n);
    assert.equal(result.effectiveMonthlyUnits, 2_592_000_000_000n);
    assert.equal(result.effectiveMonthlyFormatted, "2592000.0");
    assert.equal(result.remainderUnits, 0n);
  });

  it("floors 1000 USDC/month to 385 base units/sec (matches spike.ts)", () => {
    const result = monthlySalaryToRate("1000");
    assert.equal(result.rate, 385n);
    assert.equal(result.inputMonthlyUnits, 1_000_000_000n);
    assert.equal(result.effectiveMonthlyUnits, 385n * SECONDS_PER_MONTH);
    assert.equal(result.effectiveMonthlyFormatted, "997.92");
    assert.equal(result.remainderUnits, 2_080_000n);
  });

  it("accepts up to 6 decimal places and trims surrounding whitespace", () => {
    const min = monthlySalaryToRate("  2.592000  ");
    assert.equal(min.rate, 1n);
    assert.equal(min.remainderUnits, 0n);

    const fractional = monthlySalaryToRate("1000.123456");
    assert.equal(fractional.rate, 385n);
    assert.equal(fractional.inputMonthlyUnits, 1_000_123_456n);
  });

  it("allows the exact MAX_RATE boundary and rejects just above it", () => {
    const maxMonthly = "2592000000";
    const ok = monthlySalaryToRate(maxMonthly);
    assert.equal(ok.rate, MAX_RATE);

    assert.throws(() => monthlySalaryToRate("2592000002.592"), /MAX_RATE/);
  });

  it("rejects zero, too-small amounts that round to zero, and malformed inputs", () => {
    assert.throws(() => monthlySalaryToRate(""), /positive amount/);
    assert.throws(() => monthlySalaryToRate("   "), /positive amount/);
    assert.throws(() => monthlySalaryToRate("0"), /greater than 0/);
    assert.throws(() => monthlySalaryToRate("0.000000"), /greater than 0/);
    assert.throws(() => monthlySalaryToRate("2.591999"), /rounds down to 0/);
    assert.throws(() => monthlySalaryToRate("-100"), /positive amount/);
    assert.throws(() => monthlySalaryToRate("100.1234567"), /positive amount/);
    assert.throws(() => monthlySalaryToRate("1e6"), /positive amount/);
    assert.throws(() => monthlySalaryToRate("abc"), /positive amount/);
    assert.throws(() => monthlySalaryToRate("100."), /positive amount/);
    assert.throws(() => monthlySalaryToRate(".5"), /positive amount/);
    assert.throws(() => monthlySalaryToRate("1,000"), /positive amount/);
  });
});

describe("estimateAccrued", () => {
  it("computes accrued pay while active (matches P0-5: 385 * 598s = 230230)", () => {
    const accrued = estimateAccrued({
      banked: 0n,
      rate: 385n,
      lastCheckpoint: 1_000n,
      now: 1_598n,
      active: true,
    });
    assert.equal(accrued, 230_230n);
  });

  it("adds accrual on top of banked balance", () => {
    const accrued = estimateAccrued({
      banked: 50_000n,
      rate: 100n,
      lastCheckpoint: 100n,
      now: 125n,
      active: true,
    });
    assert.equal(accrued, 52_500n);
  });

  it("returns banked when now equals or precedes lastCheckpoint", () => {
    assert.equal(
      estimateAccrued({ banked: 42n, rate: 500n, lastCheckpoint: 100n, now: 100n, active: true }),
      42n,
    );
    assert.equal(
      estimateAccrued({ banked: 42n, rate: 500n, lastCheckpoint: 100n, now: 80n, active: true }),
      42n,
    );
  });

  it("clamps elapsed time to MAX_ELAPSED (365 days)", () => {
    const accrued = estimateAccrued({
      banked: 10n,
      rate: 385n,
      lastCheckpoint: 0n,
      now: MAX_ELAPSED + 1_000_000n,
      active: true,
    });
    assert.equal(accrued, 10n + 385n * MAX_ELAPSED);
  });

  it("returns only banked when paused regardless of elapsed time", () => {
    const accrued = estimateAccrued({
      banked: 123_456n,
      rate: 385n,
      lastCheckpoint: 0n,
      now: MAX_ELAPSED * 5n,
      active: false,
    });
    assert.equal(accrued, 123_456n);
  });
});

describe("formatTokenAmount", () => {
  it("formats bigint base units with 6 decimals without floating point", () => {
    assert.equal(formatTokenAmount(0n), "0.0");
    assert.equal(formatTokenAmount(385n), "0.000385");
    assert.equal(formatTokenAmount(997_920_000n), "997.92");
    assert.equal(formatTokenAmount(1_000_000_000_000_000n), "1000000000.0");
  });
});
