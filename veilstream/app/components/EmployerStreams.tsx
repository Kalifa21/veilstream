"use client";

import { useCallback, useEffect, useState } from "react";
import { PAYROLL_ABI } from "../../lib/abis";
import { PAYROLL_ADDRESS } from "../../lib/contracts";
import { fetchAllStreams, formatCheckpointTime, type StreamRecord } from "../../lib/streams";
import { runContractWrite, type TxStage } from "../../lib/tx";
import {
  BSC_TESTNET_EXPLORER,
  formatErrorDetails,
  isUserRejectedError,
  shortAddress,
} from "../../lib/wallet";
import { LockIcon, RefreshIcon } from "./Icons";
import { useWallet } from "./WalletContext";

interface ActionState {
  status: "idle" | TxStage | "success" | "error";
  label?: string;
  txHash?: string;
  errorSummary?: string;
  errorDetails?: string;
}

export function EmployerStreams({
  refreshNonce,
  onChanged,
}: {
  refreshNonce: number;
  onChanged: () => void;
}) {
  const { selected, account, isWrongChain } = useWallet();
  const [streams, setStreams] = useState<StreamRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [actions, setActions] = useState<Record<string, ActionState>>({});

  const loadStreams = useCallback(async () => {
    if (!account) {
      setStreams([]);
      setErrorDetails(null);
      return;
    }

    setLoading(true);
    setErrorDetails(null);
    try {
      const all = await fetchAllStreams();
      const mine = all.filter((s) => s.employer.toLowerCase() === account.toLowerCase());
      setStreams(mine);
    } catch (err) {
      setErrorDetails(formatErrorDetails(err));
    } finally {
      setLoading(false);
    }
  }, [account]);

  useEffect(() => {
    void loadStreams();
  }, [loadStreams, refreshNonce]);

  const ready = Boolean(selected && account && !isWrongChain && PAYROLL_ADDRESS);

  const toggleActive = async (stream: StreamRecord) => {
    if (!ready || !selected || !account || !PAYROLL_ADDRESS) return;
    const key = stream.id.toString();
    const nextActive = !stream.active;
    const verb = nextActive ? "Resumed" : "Paused";

    setBusyKey(key);
    setActions((prev) => ({ ...prev, [key]: { status: "simulating" } }));

    try {
      const txHash = await runContractWrite({
        walletProvider: selected.provider,
        signerAccount: account,
        contractAddress: PAYROLL_ADDRESS,
        abi: PAYROLL_ABI,
        method: "setStreamActive",
        args: [stream.id, nextActive],
        onStage: (stage) => setActions((prev) => ({ ...prev, [key]: { status: stage } })),
      });

      setActions((prev) => ({
        ...prev,
        [key]: { status: "success", label: verb, txHash },
      }));
      await loadStreams();
      onChanged();
    } catch (err) {
      setActions((prev) => ({
        ...prev,
        [key]: {
          status: "error",
          errorSummary: isUserRejectedError(err)
            ? "Transaction was cancelled in your wallet."
            : `Could not ${nextActive ? "resume" : "pause"} stream #${key}.`,
          errorDetails: formatErrorDetails(err),
        },
      }));
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="glass-card setup-card">
      <div className="section-header" style={{ marginBottom: "6px" }}>
        <div>
          <h3 className="section-title" style={{ fontSize: "1.12rem" }}>
            My streams
          </h3>
          <p className="section-desc">
            Streams created by your connected wallet. Pausing stops new pay from accruing — earned
            pay stays claimable.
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
          Connect a wallet to view streams you created.
        </p>
      ) : errorDetails ? (
        <div className="error-box" role="alert" style={{ marginTop: 0 }}>
          <div>Could not load streams from BSC Testnet RPC.</div>
          <details>
            <summary style={{ cursor: "pointer", marginTop: "4px", fontSize: "0.74rem" }}>
              Details
            </summary>
            <pre className="error-details mono">{errorDetails}</pre>
          </details>
        </div>
      ) : loading && streams.length === 0 ? (
        <p className="muted" style={{ fontSize: "0.86rem", margin: 0 }}>
          Loading streams from chain 97…
        </p>
      ) : streams.length === 0 ? (
        <div className="empty-state">
          No streams created by <span className="mono">{shortAddress(account)}</span> yet. Create
          your first encrypted stream above.
        </div>
      ) : (
        <div className="stream-list">
          {streams.map((stream) => {
            const key = stream.id.toString();
            const action = actions[key];
            const isBusy = busyKey === key;

            return (
              <article key={key} className="stream-row">
                <div className="stream-row-top">
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <span className="mono stream-id">Stream #{key}</span>
                    <span className={`pill ${stream.active ? "pill--green" : "pill--brass"}`}>
                      <span className={`dot ${stream.active ? "dot--green" : "dot--brass"}`} />
                      {stream.active ? "Active" : "Paused"}
                    </span>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className={`btn btn--sm ${stream.active ? "" : "btn--primary"}`}
                      onClick={() => void toggleActive(stream)}
                      disabled={!ready || busyKey !== null}
                    >
                      {isBusy
                        ? `${action?.status ?? "working"}…`
                        : stream.active
                          ? "Pause"
                          : "Resume"}
                    </button>
                  </div>
                </div>

                <div className="stream-row-grid">
                  <div className="stream-metric">
                    <span className="health-label">Employee</span>
                    <a
                      className="mono"
                      style={{ fontSize: "0.84rem" }}
                      href={`${BSC_TESTNET_EXPLORER}/address/${stream.employee}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {shortAddress(stream.employee)}
                    </a>
                  </div>
                  <div className="stream-metric">
                    <span className="health-label">Rate</span>
                    <span className="encrypted-val">
                      <LockIcon width={12} height={12} />
                      Encrypted
                    </span>
                  </div>
                  <div className="stream-metric">
                    <span className="health-label">Banked</span>
                    <span className="encrypted-val">
                      <LockIcon width={12} height={12} />
                      Encrypted
                    </span>
                  </div>
                  <div className="stream-metric">
                    <span className="health-label">Total claimed</span>
                    <span className="encrypted-val">
                      <LockIcon width={12} height={12} />
                      Encrypted
                    </span>
                  </div>
                </div>

                <div className="muted" style={{ fontSize: "0.74rem" }}>
                  Last checkpoint: {formatCheckpointTime(stream.lastCheckpoint)}
                </div>

                {action?.status === "success" && action.txHash && (
                  <div className="step-feedback">
                    <span className="pill pill--green">{action.label ?? "Updated"}</span>
                    <a
                      className="mono"
                      href={`${BSC_TESTNET_EXPLORER}/tx/${action.txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ fontSize: "0.78rem" }}
                    >
                      View tx {shortAddress(action.txHash)}
                    </a>
                  </div>
                )}

                {action?.status === "error" && action.errorSummary && (
                  <div className="error-box" role="alert" style={{ marginTop: 0 }}>
                    <div>{action.errorSummary}</div>
                    {action.errorDetails && (
                      <details>
                        <summary style={{ cursor: "pointer", marginTop: "4px", fontSize: "0.74rem" }}>
                          Details
                        </summary>
                        <pre className="error-details mono">{action.errorDetails}</pre>
                      </details>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
