"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchAllStreams, formatCheckpointTime, type StreamRecord } from "../../lib/streams";
import { BSC_TESTNET_EXPLORER, formatErrorDetails, shortAddress } from "../../lib/wallet";
import { LockIcon, RefreshIcon } from "./Icons";
import { useWallet } from "./WalletContext";

export function EmployerStreams({ refreshNonce }: { refreshNonce: number }) {
  const { account } = useWallet();
  const [streams, setStreams] = useState<StreamRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);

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

  return (
    <div className="glass-card setup-card">
      <div className="section-header" style={{ marginBottom: "6px" }}>
        <div>
          <h3 className="section-title" style={{ fontSize: "1.12rem" }}>
            My streams
          </h3>
          <p className="section-desc">
            Streams created by your connected wallet. Salary figures stay encrypted on chain.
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
          {streams.map((stream) => (
            <article key={stream.id.toString()} className="stream-row">
              <div className="stream-row-top">
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span className="mono stream-id">Stream #{stream.id.toString()}</span>
                  <span className={`pill ${stream.active ? "pill--green" : "pill--brass"}`}>
                    <span className={`dot ${stream.active ? "dot--green" : "dot--brass"}`} />
                    {stream.active ? "Active" : "Paused"}
                  </span>
                </div>
                <span className="muted" style={{ fontSize: "0.76rem" }}>
                  Last checkpoint: {formatCheckpointTime(stream.lastCheckpoint)}
                </span>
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
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
