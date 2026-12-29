"use client";

import { ZeroAddress, getAddress, isAddress } from "ethers";
import { useMemo, useState } from "react";
import { PAYROLL_ABI } from "../../lib/abis";
import { CHAIN_ID, PAYROLL_ADDRESS } from "../../lib/contracts";
import { formatTokenAmount, monthlySalaryToRate } from "../../lib/money";
import { runContractWrite } from "../../lib/tx";
import {
  BSC_TESTNET_EXPLORER,
  formatErrorDetails,
  isUserRejectedError,
  shortAddress,
} from "../../lib/wallet";
import { encryptRate } from "../../lib/zamaEncrypt";
import { LockIcon } from "./Icons";
import { useWallet } from "./WalletContext";

type CreateStage =
  | "idle"
  | "preparing keys"
  | "encrypting"
  | "simulating"
  | "waiting for wallet"
  | "confirming"
  | "success"
  | "error";

const ORDERED_STAGES: readonly CreateStage[] = [
  "preparing keys",
  "encrypting",
  "simulating",
  "waiting for wallet",
  "confirming",
];

function validateEmployee(raw: string): { address: `0x${string}` | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { address: null, error: null };
  if (!isAddress(trimmed)) return { address: null, error: "Enter a valid wallet address." };
  const normalized = getAddress(trimmed) as `0x${string}`;
  if (normalized === ZeroAddress) {
    return { address: null, error: "Employee address cannot be the zero address." };
  }
  return { address: normalized, error: null };
}

export function CreateStreamForm({ onCreated }: { onCreated: () => void }) {
  const { selected, account, isWrongChain, ensureSdk } = useWallet();
  const [employeeInput, setEmployeeInput] = useState("");
  const [salaryInput, setSalaryInput] = useState("");
  const [stage, setStage] = useState<CreateStage>("idle");
  const [txHash, setTxHash] = useState<string | null>(null);
  const [errorSummary, setErrorSummary] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);

  const employeeCheck = useMemo(() => validateEmployee(employeeInput), [employeeInput]);

  const salaryCheck = useMemo(() => {
    if (!salaryInput.trim()) return { breakdown: null, error: null };
    try {
      return { breakdown: monthlySalaryToRate(salaryInput), error: null };
    } catch (err) {
      return {
        breakdown: null,
        error: err instanceof Error ? err.message : "Invalid salary amount.",
      };
    }
  }, [salaryInput]);

  const busy = ORDERED_STAGES.includes(stage);
  const ready = Boolean(selected && account && !isWrongChain && PAYROLL_ADDRESS);
  const canSubmit = ready && !busy && employeeCheck.address !== null && salaryCheck.breakdown !== null;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || !account || !PAYROLL_ADDRESS) return;
    if (!employeeCheck.address || !salaryCheck.breakdown) return;

    setTxHash(null);
    setErrorSummary(null);
    setErrorDetails(null);

    try {
      setStage("preparing keys");
      const sdk = ensureSdk();

      setStage("encrypting");
      const { handle, inputProof } = await encryptRate(
        sdk,
        selected.provider,
        salaryCheck.breakdown.rate,
      );

      const hash = await runContractWrite({
        walletProvider: selected.provider,
        signerAccount: account,
        contractAddress: PAYROLL_ADDRESS,
        abi: PAYROLL_ABI,
        method: "createStream",
        args: [employeeCheck.address, handle, inputProof],
        onStage: (nextStage) => setStage(nextStage),
      });

      setTxHash(hash);
      setStage("success");
      setSalaryInput("");
      onCreated();
    } catch (err) {
      setStage("error");
      setErrorSummary(
        isUserRejectedError(err)
          ? "Transaction was cancelled in your wallet."
          : "Could not create the encrypted stream.",
      );
      setErrorDetails(formatErrorDetails(err));
    }
  };

  const activeStageIndex = ORDERED_STAGES.indexOf(stage);

  return (
    <form className="glass-card setup-card" onSubmit={(e) => void handleSubmit(e)}>
      <div className="section-header" style={{ marginBottom: "8px" }}>
        <div>
          <h3 className="section-title" style={{ fontSize: "1.12rem" }}>
            Create encrypted stream
          </h3>
          <p className="section-desc">
            Your salary is encrypted in a browser Web Worker before submission. First run downloads
            large encryption keys and WASM.
          </p>
        </div>
        <span className="pill pill--green">
          <LockIcon width={12} height={12} />
          Private rate
        </span>
      </div>

      <div className="setup-controls">
        <label className="field">
          <span className="field-label">Employee wallet address</span>
          <input
            type="text"
            className="glass-input mono"
            value={employeeInput}
            onChange={(e) => setEmployeeInput(e.target.value)}
            placeholder="0x…"
            disabled={!ready || busy}
            autoComplete="off"
          />
          {employeeCheck.error && <span className="field-error">{employeeCheck.error}</span>}
        </label>

        <label className="field">
          <span className="field-label">Monthly salary (USDCMock, 30-day month)</span>
          <input
            type="text"
            inputMode="decimal"
            className="glass-input mono"
            value={salaryInput}
            onChange={(e) => setSalaryInput(e.target.value)}
            placeholder="1000"
            disabled={!ready || busy}
          />
          {salaryCheck.error && <span className="field-error">{salaryCheck.error}</span>}
        </label>
      </div>

      {salaryCheck.breakdown && (
        <div className="rate-preview">
          <div className="rate-preview-row">
            <span className="muted">Per-second rate (encrypted on chain)</span>
            <span className="mono">{salaryCheck.breakdown.rate.toString()} units/sec</span>
          </div>
          <div className="rate-preview-row">
            <span className="muted">Actual monthly total after rounding down</span>
            <span className="mono">{salaryCheck.breakdown.effectiveMonthlyFormatted} USDC</span>
          </div>
          {salaryCheck.breakdown.remainderUnits > 0n && (
            <div className="rate-preview-note">
              Rounds down by{" "}
              <span className="mono">
                {formatTokenAmount(salaryCheck.breakdown.remainderUnits)} USDC
              </span>{" "}
              per 30-day month to fit whole token base units per second.
            </div>
          )}
        </div>
      )}

      {!account && (
        <p className="muted" style={{ fontSize: "0.86rem", margin: 0 }}>
          Connect a wallet from the top bar to create a stream.
        </p>
      )}
      {account && isWrongChain && (
        <p className="muted" style={{ fontSize: "0.86rem", margin: 0 }}>
          Switch to BSC Testnet (chain {CHAIN_ID}) to create a stream.
        </p>
      )}

      {(busy || stage === "success") && (
        <div className="stage-track" aria-live="polite">
          {ORDERED_STAGES.map((label, idx) => {
            const done = stage === "success" || idx < activeStageIndex;
            const current = stage === label;
            return (
              <span
                key={label}
                className={`pill ${done ? "pill--green" : current ? "pill--brass" : ""}`}
              >
                <span className={`dot ${done ? "dot--green" : current ? "dot--brass" : "dot--muted"}`} />
                {label}
              </span>
            );
          })}
        </div>
      )}

      <div className="row-between">
        <span className="muted" style={{ fontSize: "0.8rem" }}>
          Creating a stream never moves tokens until the employee claims.
        </span>
        <button type="submit" className="btn btn--primary" disabled={!canSubmit}>
          {busy ? `${stage}…` : "Create stream"}
        </button>
      </div>

      {stage === "success" && txHash && (
        <div className="step-feedback">
          <span className="pill pill--green">Stream created</span>
          <a
            className="mono"
            href={`${BSC_TESTNET_EXPLORER}/tx/${txHash}`}
            target="_blank"
            rel="noreferrer"
            style={{ fontSize: "0.8rem" }}
          >
            View tx {shortAddress(txHash)}
          </a>
        </div>
      )}

      {stage === "error" && errorSummary && (
        <div className="error-box" role="alert" style={{ marginTop: 0 }}>
          <div>{errorSummary}</div>
          {errorDetails && (
            <details>
              <summary style={{ cursor: "pointer", marginTop: "4px", fontSize: "0.74rem" }}>
                Details
              </summary>
              <pre className="error-details mono">{errorDetails}</pre>
            </details>
          )}
        </div>
      )}
    </form>
  );
}
