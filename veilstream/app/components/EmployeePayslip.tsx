"use client";

import { useCallback, useEffect, useState } from "react";
import { PAYROLL_ABI } from "../../lib/abis";
import { PAYROLL_ADDRESS } from "../../lib/contracts";
import { decryptStreamFigures, type ClearStreamFigures } from "../../lib/decrypt";
import { SECONDS_PER_MONTH, estimateAccrued, formatTokenAmount } from "../../lib/money";
import { fetchAllStreams, formatCheckpointTime, type StreamRecord } from "../../lib/streams";
import { runContractWrite, type TxStage } from "../../lib/tx";
import {
  BSC_TESTNET_EXPLORER,
  formatErrorDetails,
  isUserRejectedError,
  shortAddress,
} from "../../lib/wallet";
import { EyeIcon, LockIcon, RefreshIcon } from "./Icons";
import { useWallet } from "./WalletContext";

interface RevealError {
  summary: string;
  details: string;
}

interface ClaimState {
  status: "idle" | TxStage | "success" | "error";
  txHash?: string;
  errorSummary?: string;
  errorDetails?: string;
}

function summarizeClaimError(err: unknown): string {
  if (isUserRejectedError(err)) {
    return "Claim transaction was cancelled in your wallet.";
  }
  const raw = formatErrorDetails(err);
  if (raw.includes("ERC7984UnauthorizedSpender")) {
    return "Employer has not authorized the payroll contract (setOperator), or authorization expired.";
  }
  if (raw.includes("ERC7984ZeroBalance")) {
    return "Employer has not wrapped any cUSDCMock yet.";
  }
  if (raw.includes("NotEmployee")) {
    return "Only the employee wallet for this stream can claim.";
  }
  return "Claim could not complete.";
}

export function EmployeePayslip({
  refreshNonce = 0,
  onChanged,
}: {
  refreshNonce?: number;
  onChanged?: () => void;
}) {
  const { selected, account, chainId, isWrongChain, ensureSdk } = useWallet();
  const [allStreams, setAllStreams] = useState<StreamRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Record<string, ClearStreamFigures>>({});
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [revealErrors, setRevealErrors] = useState<Record<string, RevealError>>({});
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [claimStates, setClaimStates] = useState<Record<string, ClaimState>>({});
  const [nowSec, setNowSec] = useState<bigint>(() => BigInt(Math.floor(Date.now() / 1000)));

  // Third-wallet access check state
  const [probeIdInput, setProbeIdInput] = useState("");
  const [probeBusy, setProbeBusy] = useState(false);
  const [probeResult, setProbeResult] = useState<ClearStreamFigures | null>(null);
  const [probeError, setProbeError] = useState<RevealError | null>(null);

  // Wipe ALL decrypted figures whenever wallet, account, or chain changes.
  useEffect(() => {
    setRevealed({});
    setRevealErrors({});
    setClaimStates({});
    setProbeResult(null);
    setProbeError(null);
  }, [account, chainId, selected]);

  // Live 1-second clock for active payslip estimates (only runs when something is revealed).
  const hasRevealed = Object.keys(revealed).length > 0 || probeResult !== null;
  useEffect(() => {
    if (!hasRevealed) return;
    setNowSec(BigInt(Math.floor(Date.now() / 1000)));
    const timer = window.setInterval(() => {
      setNowSec(BigInt(Math.floor(Date.now() / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasRevealed]);

  const loadStreams = useCallback(async () => {
    if (!account) {
      setAllStreams([]);
      setLoadError(null);
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const list = await fetchAllStreams();
      setAllStreams(list);
    } catch (err) {
      setLoadError(formatErrorDetails(err));
    } finally {
      setLoading(false);
    }
  }, [account]);

  useEffect(() => {
    void loadStreams();
  }, [loadStreams, refreshNonce]);

  const myStreams = account
    ? allStreams.filter((s) => s.employee.toLowerCase() === account.toLowerCase())
    : [];

  const ready = Boolean(selected && account && !isWrongChain && PAYROLL_ADDRESS);

  const revealStream = async (stream: StreamRecord) => {
    if (!ready) return;
    const key = stream.id.toString();
    setRevealingId(key);
    setRevealErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });

    try {
      const sdk = ensureSdk();
      const clear = await decryptStreamFigures(sdk, stream);
      setRevealed((prev) => ({ ...prev, [key]: clear }));
    } catch (err) {
      setRevealErrors((prev) => ({
        ...prev,
        [key]: {
          summary: isUserRejectedError(err)
            ? "Permit signature was cancelled in your wallet."
            : "Could not decrypt this payslip. Only the employer, employee, or a valid auditor can reveal it.",
          details: formatErrorDetails(err),
        },
      }));
    } finally {
      setRevealingId(null);
    }
  };

  const claimStream = async (stream: StreamRecord) => {
    if (!ready || !selected || !account || !PAYROLL_ADDRESS) return;
    const key = stream.id.toString();
    setClaimingId(key);
    setClaimStates((prev) => ({ ...prev, [key]: { status: "simulating" } }));

    try {
      const txHash = await runContractWrite({
        walletProvider: selected.provider,
        signerAccount: account,
        contractAddress: PAYROLL_ADDRESS,
        abi: PAYROLL_ABI,
        method: "claim",
        args: [stream.id],
        onStage: (stage) => setClaimStates((prev) => ({ ...prev, [key]: { status: stage } })),
      });

      // Clear stale revealed numbers so the employee re-reveals the fresh on-chain total.
      setRevealed((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setClaimStates((prev) => ({ ...prev, [key]: { status: "success", txHash } }));
      await loadStreams();
      onChanged?.();
    } catch (err) {
      setClaimStates((prev) => ({
        ...prev,
        [key]: {
          status: "error",
          errorSummary: summarizeClaimError(err),
          errorDetails: formatErrorDetails(err),
        },
      }));
    } finally {
      setClaimingId(null);
    }
  };

  const hideStream = (id: bigint) => {
    const key = id.toString();
    setRevealed((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const runProbe = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready) return;
    setProbeResult(null);
    setProbeError(null);

    const trimmed = probeIdInput.trim();
    if (!/^\d+$/.test(trimmed)) {
      setProbeError({
        summary: "Enter a non-negative stream ID number.",
        details: `Invalid stream ID: "${probeIdInput}"`,
      });
      return;
    }

    const targetId = BigInt(trimmed);
    const stream = allStreams.find((s) => s.id === targetId);
    if (!stream) {
      setProbeError({
        summary: `Stream #${trimmed} was not found.`,
        details: `Available stream count: ${allStreams.length}`,
      });
      return;
    }

    setProbeBusy(true);
    try {
      const sdk = ensureSdk();
      const clear = await decryptStreamFigures(sdk, stream);
      setProbeResult(clear);
    } catch (err) {
      setProbeError({
        summary: isUserRejectedError(err)
          ? "Permit signature was cancelled in your wallet."
          : "Access denied: this wallet is not authorized to decrypt this stream.",
        details: formatErrorDetails(err),
      });
    } finally {
      setProbeBusy(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      <div className="glass-card setup-card">
        <div className="section-header" style={{ marginBottom: "6px" }}>
          <div>
            <h3 className="section-title" style={{ fontSize: "1.12rem" }}>
              My payslips
            </h3>
            <p className="section-desc">
              Values stay locked until you sign a free permit. Claim works on active and paused
              streams; if the employer balance is short, 0 transfers and the rest stays banked.
            </p>
          </div>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => void loadStreams()}
            disabled={!account || loading}
          >
            <RefreshIcon width={14} height={14} />
            {loading ? "Loading…" : "Refresh"}
          </button>
        </div>

        {!account ? (
          <p className="muted" style={{ fontSize: "0.86rem", margin: 0 }}>
            Connect your employee wallet from the top bar to view, reveal, and claim your payslip.
          </p>
        ) : loadError ? (
          <div className="error-box" role="alert" style={{ marginTop: 0 }}>
            <div>Could not load payslips from BSC Testnet RPC.</div>
            <details>
              <summary style={{ cursor: "pointer", marginTop: "4px", fontSize: "0.74rem" }}>
                Details
              </summary>
              <pre className="error-details mono">{loadError}</pre>
            </details>
          </div>
        ) : loading && myStreams.length === 0 ? (
          <p className="muted" style={{ fontSize: "0.86rem", margin: 0 }}>
            Loading streams from chain 97…
          </p>
        ) : myStreams.length === 0 ? (
          <div className="empty-state">
            No streams pay <span className="mono">{shortAddress(account)}</span> yet.
          </div>
        ) : (
          <div className="stream-list">
            {myStreams.map((stream) => {
              const key = stream.id.toString();
              const clear = revealed[key];
              const isRevealing = revealingId === key;
              const isClaiming = claimingId === key;
              const err = revealErrors[key];
              const claim = claimStates[key];
              const liveEstimate = clear
                ? estimateAccrued({
                    banked: clear.banked,
                    rate: clear.rate,
                    lastCheckpoint: stream.lastCheckpoint,
                    now: nowSec,
                    active: stream.active,
                  })
                : null;

              return (
                <article key={key} className="stream-row">
                  <div className="stream-row-top">
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <span className="mono stream-id">Stream #{key}</span>
                      <span className={`pill ${stream.active ? "pill--green" : "pill--brass"}`}>
                        <span className={`dot ${stream.active ? "dot--green" : "dot--brass"}`} />
                        {stream.active ? "Active" : "Paused"}
                      </span>
                      <span className="muted" style={{ fontSize: "0.76rem" }}>
                        From{" "}
                        <a
                          className="mono"
                          href={`${BSC_TESTNET_EXPLORER}/address/${stream.employer}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {shortAddress(stream.employer)}
                        </a>
                      </span>
                    </div>

                    <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                      {clear ? (
                        <button
                          type="button"
                          className="btn btn--sm"
                          onClick={() => hideStream(stream.id)}
                          disabled={isClaiming}
                        >
                          <LockIcon width={13} height={13} />
                          Hide
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn--sm"
                          onClick={() => void revealStream(stream)}
                          disabled={!ready || revealingId !== null || claimingId !== null}
                        >
                          <EyeIcon width={13} height={13} />
                          {isRevealing ? "Sign permit…" : "Reveal payslip"}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => void claimStream(stream)}
                        disabled={!ready || claimingId !== null}
                      >
                        {isClaiming ? `${claim?.status ?? "claiming"}…` : "Claim"}
                      </button>
                    </div>
                  </div>

                  <div className="stream-row-grid">
                    <div className="stream-metric">
                      <span className="health-label">Monthly rate (30d)</span>
                      {clear ? (
                        <>
                          <span className="mono metric-clear">
                            {formatTokenAmount(clear.rate * SECONDS_PER_MONTH)} USDC
                          </span>
                          <span className="mono muted" style={{ fontSize: "0.72rem" }}>
                            {clear.rate.toString()} units/sec
                          </span>
                        </>
                      ) : (
                        <span className="encrypted-val">
                          <LockIcon width={12} height={12} />
                          Encrypted
                        </span>
                      )}
                    </div>

                    <div className="stream-metric">
                      <span className="health-label">Banked</span>
                      {clear ? (
                        <span className="mono metric-clear">
                          {formatTokenAmount(clear.banked)} USDC
                        </span>
                      ) : (
                        <span className="encrypted-val">
                          <LockIcon width={12} height={12} />
                          Encrypted
                        </span>
                      )}
                    </div>

                    <div className="stream-metric">
                      <span className="health-label">Total claimed</span>
                      {clear ? (
                        <span className="mono metric-clear">
                          {formatTokenAmount(clear.totalClaimed)} USDC
                        </span>
                      ) : (
                        <span className="encrypted-val">
                          <LockIcon width={12} height={12} />
                          Encrypted
                        </span>
                      )}
                    </div>

                    <div className="stream-metric">
                      <span className="health-label">
                        Claimable now{" "}
                        {clear && (
                          <span
                            className="pill pill--brass"
                            style={{ padding: "1px 6px", fontSize: "0.65rem" }}
                          >
                            estimate
                          </span>
                        )}
                      </span>
                      {liveEstimate !== null ? (
                        <>
                          <span className="mono metric-estimate">
                            {formatTokenAmount(liveEstimate)} USDC
                          </span>
                          <span className="muted" style={{ fontSize: "0.72rem" }}>
                            {stream.active ? "Ticks live (365d cap)" : "Paused — flat estimate"}
                          </span>
                        </>
                      ) : (
                        <span className="encrypted-val">
                          <LockIcon width={12} height={12} />
                          Encrypted
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="muted" style={{ fontSize: "0.74rem" }}>
                    Last checkpoint: {formatCheckpointTime(stream.lastCheckpoint)}
                  </div>

                  {claim?.status === "success" && claim.txHash && (
                    <div className="step-feedback">
                      <span className="pill pill--green">Claim confirmed</span>
                      <a
                        className="mono"
                        href={`${BSC_TESTNET_EXPLORER}/tx/${claim.txHash}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ fontSize: "0.78rem" }}
                      >
                        View tx {shortAddress(claim.txHash)}
                      </a>
                      <span className="muted" style={{ fontSize: "0.76rem" }}>
                        Click <strong>Reveal payslip</strong> to confirm your updated total claimed.
                      </span>
                    </div>
                  )}

                  {claim?.status === "error" && claim.errorSummary && (
                    <div className="error-box" role="alert" style={{ marginTop: 0 }}>
                      <div>{claim.errorSummary}</div>
                      {claim.errorDetails && (
                        <details>
                          <summary style={{ cursor: "pointer", marginTop: "4px", fontSize: "0.74rem" }}>
                            Details
                          </summary>
                          <pre className="error-details mono">{claim.errorDetails}</pre>
                        </details>
                      )}
                    </div>
                  )}

                  {err && (
                    <div className="error-box" role="alert" style={{ marginTop: 0 }}>
                      <div>{err.summary}</div>
                      <details>
                        <summary style={{ cursor: "pointer", marginTop: "4px", fontSize: "0.74rem" }}>
                          Details
                        </summary>
                        <pre className="error-details mono">{err.details}</pre>
                      </details>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      <form className="glass-card setup-card" onSubmit={(e) => void runProbe(e)}>
        <div className="section-header" style={{ marginBottom: 0 }}>
          <div>
            <h3 className="section-title" style={{ fontSize: "1rem" }}>
              Privacy access check
            </h3>
            <p className="section-desc">
              Try revealing any stream ID from your current wallet to verify unauthorized wallets
              are blocked by encryption permissions.
            </p>
          </div>
        </div>

        <div className="probe-row">
          <input
            type="text"
            inputMode="numeric"
            className="glass-input mono"
            value={probeIdInput}
            onChange={(e) => setProbeIdInput(e.target.value)}
            placeholder="Stream ID (e.g. 2)"
            disabled={!ready || probeBusy}
            style={{ maxWidth: "220px" }}
          />
          <button
            type="submit"
            className="btn btn--sm"
            disabled={!ready || probeBusy || !probeIdInput.trim()}
          >
            <EyeIcon width={13} height={13} />
            {probeBusy ? "Checking…" : "Attempt reveal"}
          </button>
          {probeResult && (
            <button type="button" className="btn btn--sm" onClick={() => setProbeResult(null)}>
              Hide
            </button>
          )}
        </div>

        {probeResult && (
          <div className="rate-preview">
            <div className="rate-preview-row">
              <span className="muted">Authorized — decrypted rate</span>
              <span className="mono">{probeResult.rate.toString()} units/sec</span>
            </div>
            <div className="rate-preview-row">
              <span className="muted">Banked / Total claimed</span>
              <span className="mono">
                {formatTokenAmount(probeResult.banked)} /{" "}
                {formatTokenAmount(probeResult.totalClaimed)} USDC
              </span>
            </div>
          </div>
        )}

        {probeError && (
          <div className="error-box" role="alert" style={{ marginTop: 0 }}>
            <div>{probeError.summary}</div>
            <details>
              <summary style={{ cursor: "pointer", marginTop: "4px", fontSize: "0.74rem" }}>
                Details
              </summary>
              <pre className="error-details mono">{probeError.details}</pre>
            </details>
          </div>
        )}
      </form>
    </div>
  );
}
