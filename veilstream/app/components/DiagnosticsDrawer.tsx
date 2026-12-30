"use client";

import { Interface, JsonRpcProvider } from "ethers";
import { useEffect, useState, useSyncExternalStore } from "react";
import { PAYROLL_ABI } from "../../lib/abis";
import { CHAIN_ID, PAYROLL_ADDRESS } from "../../lib/contracts";
import {
  clearDiagnostics,
  getDiagnostics,
  recordDiagnostic,
  subscribeDiagnostics,
  type DiagnosticEntry,
} from "../../lib/diagnostics";
import { BSC_TESTNET_RPC } from "../../lib/wallet";

const OUTSIDER = "0x000000000000000000000000000000000000dEaD";
const EMPTY_DIAGNOSTICS: readonly DiagnosticEntry[] = [];

function formatEntryText(entry: DiagnosticEntry): string {
  return [
    `[${entry.timestamp}] ${entry.source}`,
    entry.stage ? `stage: ${entry.stage}` : null,
    entry.code ? `code: ${entry.code}` : null,
    `summary: ${entry.summary}`,
    entry.raw,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

export function DiagnosticsDrawer() {
  const entries = useSyncExternalStore(
    subscribeDiagnostics,
    getDiagnostics,
    () => EMPTY_DIAGNOSTICS,
  );
  const [open, setOpen] = useState(false);
  const [testingRevert, setTestingRevert] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === key ? null : prev));
      }, 1500);
    } catch {
      setCopiedId(null);
    }
  };

  // Zero-gas read-only eth_call forcing a real CALL_EXCEPTION / NotEmployee() revert.
  const runForcedRevertCheck = async () => {
    if (!PAYROLL_ADDRESS) {
      recordDiagnostic({
        source: "forced-revert-test",
        stage: "simulating",
        summary: "NEXT_PUBLIC_PAYROLL_ADDRESS is missing.",
        error: new Error("Configure NEXT_PUBLIC_PAYROLL_ADDRESS first."),
      });
      return;
    }

    setTestingRevert(true);
    const provider = new JsonRpcProvider(BSC_TESTNET_RPC, CHAIN_ID);
    try {
      const iface = new Interface(PAYROLL_ABI);
      const data = iface.encodeFunctionData("claim", [0n]);
      await provider.call({ to: PAYROLL_ADDRESS, from: OUTSIDER, data });
      recordDiagnostic({
        source: "claim(0) forced-revert check",
        stage: "simulating",
        summary: "Unexpectedly succeeded without reverting.",
        error: new Error("Expected CALL_EXCEPTION revert."),
      });
    } catch (err) {
      recordDiagnostic({
        source: "claim(0) forced-revert check",
        stage: "simulating",
        summary: "Expected revert captured from read-only eth_call (zero gas).",
        error: err,
      });
    } finally {
      provider.destroy();
      setTestingRevert(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="diag-toggle"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="diagnostics-drawer"
      >
        <span className={`dot ${entries.length > 0 ? "dot--danger" : "dot--muted"}`} />
        <span>Diagnostics</span>
        {entries.length > 0 && <span className="diag-count mono">{entries.length}</span>}
      </button>

      {open && (
        <aside
          id="diagnostics-drawer"
          className="diag-drawer"
          role="dialog"
          aria-label="Diagnostics"
        >
          <div className="diag-header">
            <div>
              <h2 className="popover-title">Diagnostics</h2>
              <p className="popover-subtitle">
                Raw CALL_EXCEPTION and estimateGas errors (closed by default, no keys or inputs
                logged).
              </p>
            </div>
            <button type="button" className="btn btn--sm" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>

          <div className="diag-toolbar">
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => void runForcedRevertCheck()}
              disabled={testingRevert}
            >
              {testingRevert ? "Calling…" : "Test forced revert"}
            </button>
            {entries.length > 0 && (
              <>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() =>
                    void copyText("all", entries.map(formatEntryText).join("\n\n---\n\n"))
                  }
                >
                  {copiedId === "all" ? "Copied all" : "Copy all"}
                </button>
                <button type="button" className="btn btn--danger btn--sm" onClick={clearDiagnostics}>
                  Clear
                </button>
              </>
            )}
          </div>

          {entries.length === 0 ? (
            <div className="empty-state" style={{ fontSize: "0.82rem" }}>
              No errors captured yet. Failed transactions or simulations appear here automatically.
            </div>
          ) : (
            <div className="diag-list">
              {entries.map((entry) => {
                const copyKey = String(entry.id);
                return (
                  <article key={entry.id} className="diag-entry">
                    <div className="row-between">
                      <div style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" }}>
                        <span className="mono" style={{ fontSize: "0.74rem", color: "var(--muted)" }}>
                          {entry.timestamp}
                        </span>
                        <strong style={{ fontSize: "0.82rem" }}>{entry.source}</strong>
                        {entry.stage && <span className="pill">{entry.stage}</span>}
                        {entry.code && <span className="pill pill--danger mono">{entry.code}</span>}
                      </div>
                      <button
                        type="button"
                        className="btn btn--sm"
                        style={{ padding: "4px 10px", fontSize: "0.72rem" }}
                        onClick={() => void copyText(copyKey, formatEntryText(entry))}
                      >
                        {copiedId === copyKey ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <div style={{ fontSize: "0.8rem", color: "var(--danger)" }}>{entry.summary}</div>
                    <pre className="diag-raw mono">{entry.raw}</pre>
                  </article>
                );
              })}
            </div>
          )}
        </aside>
      )}
    </>
  );
}
