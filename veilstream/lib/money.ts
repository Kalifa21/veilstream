import { formatUnits, parseUnits } from "ethers";

export const TOKEN_DECIMALS = 6;
export const SECONDS_PER_MONTH = 2_592_000n; // 30 days * 86,400 seconds
export const MAX_RATE = 1_000_000_000n; // base units per second (matches ConfidentialPayroll.sol)
export const MAX_ELAPSED = 31_536_000n; // 365 days * 86,400 seconds (matches ConfidentialPayroll.sol)

const DECIMAL_INPUT_RE = /^\d+(?:\.\d{1,6})?$/;

export interface SalaryRateBreakdown {
  rate: bigint;
  inputMonthlyUnits: bigint;
  effectiveMonthlyUnits: bigint;
  effectiveMonthlyFormatted: string;
  remainderUnits: bigint;
}

export interface EstimateAccruedParams {
  banked: bigint;
  rate: bigint;
  lastCheckpoint: bigint;
  now: bigint;
  active: boolean;
}

export function monthlySalaryToRate(monthlyInput: string): SalaryRateBreakdown {
  const trimmed = monthlyInput.trim();
  if (!DECIMAL_INPUT_RE.test(trimmed)) {
    throw new Error("Enter a positive amount with up to 6 decimal places.");
  }

  const inputMonthlyUnits = parseUnits(trimmed, TOKEN_DECIMALS);
  if (inputMonthlyUnits <= 0n) {
    throw new Error("Monthly salary must be greater than 0.");
  }

  const rate = inputMonthlyUnits / SECONDS_PER_MONTH;
  if (rate <= 0n) {
    throw new Error("Monthly salary is too small (rounds down to 0 per second).");
  }
  if (rate > MAX_RATE) {
    throw new Error(`Per-second rate exceeds MAX_RATE (${MAX_RATE.toString()}).`);
  }

  const effectiveMonthlyUnits = rate * SECONDS_PER_MONTH;
  const remainderUnits = inputMonthlyUnits - effectiveMonthlyUnits;

  return {
    rate,
    inputMonthlyUnits,
    effectiveMonthlyUnits,
    effectiveMonthlyFormatted: formatUnits(effectiveMonthlyUnits, TOKEN_DECIMALS),
    remainderUnits,
  };
}

export function estimateAccrued(params: EstimateAccruedParams): bigint {
  const { banked, rate, lastCheckpoint, now, active } = params;
  if (!active || now <= lastCheckpoint) {
    return banked;
  }

  const rawElapsed = now - lastCheckpoint;
  const elapsed = rawElapsed > MAX_ELAPSED ? MAX_ELAPSED : rawElapsed;
  return banked + rate * elapsed;
}

export function formatTokenAmount(units: bigint): string {
  return formatUnits(units, TOKEN_DECIMALS);
}
