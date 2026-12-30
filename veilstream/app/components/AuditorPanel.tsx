"use client";

import { DelegationNotPropagatedError, type DelegationStatus } from "@zama-fhe/sdk";
import { ZeroAddress, getAddress, isAddress } from "ethers";
import { useEffect, useState } from "react";
import { CHAIN_ID, PAYROLL_ADDRESS } from "../../lib/contracts";
import { delegatedDecryptStreamFigures, type ClearStreamFigures } from "../../lib/decrypt";
import { SECONDS_PER_MONTH, formatTokenAmount } from "../../lib/money";
import { fetchAllStreams, formatCheckpointTime, type StreamRecord } from "../../lib/streams";
import {
  BSC_TESTNET_EXPLORER,
  formatErrorDetails,
  isUserRejectedError,
  shortAddress,
} from "../../lib/wallet";
import { EyeIcon, LockIcon, ShieldIcon } from "./Icons";
import { useWallet } from "./WalletContext";

interface UiError {
  summary: string;
  details: string;
}

interface ActionResult {
  status: "idle" | "busy" | "success" | "error";
  label?: string;
  txHash?: string;
  error?: UiError;
}

const UINT64_MAX = (1n << 64n) - 1n;

const EXPIRY_OPTIONS = [
  { label: "2 hours", hours: 2 },
  { label: "1 day", hours: 24 },
  { label: "7 days", hours: 24 * 7 },
  { label: "30 days", hours: 24 * 30 },
] as const;

function validateAddress(raw: string): { address: `0x${string}` | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { address: null, error: null };
  if (!isAddress(trimmed)) return { address: null, error: "Enter a valid wallet address." };
  const normalized = getAddress(trimmed) as `0x${string}`;
  if (normalized === ZeroAddress) {
    return { address: null, error: "Address cannot be the zero address." };
  }
  return { address: normalized, error: null };
}

function summarizeDelegationError(err: unknown): string {
  if (isUserRejectedError(err)) return "Request was cancelled in your wallet.";
  if (err instanceof DelegationNotPropagatedError) {
    return "Delegation is still propagating across the network. Wait a few seconds and try again.";
  }
  const raw = formatErrorDetails(err);
  if (raw.includes("DelegationNotFound")) {
    return "No active delegation was found for this auditor address.";
  }
  if (raw.includes("DelegationSelfNotAllowed")) {
    return "You cannot delegate decryption access to your own wallet.";
  }
  if (raw.includes("DelegationExpirationTooSoon")) {
    return "Expiry must be at least 1 hour in the future.";
  }
  if (raw.includes("DelegationExpiryUnchanged")) {
    return "The delegation already has that exact expiry time.";
  }
  if (raw.includes("DelegationDelegateEqualsContract")) {
    return "Auditor address cannot be the payroll contract address.";
  }
  return "Delegation request could not complete.";
}

function formatExpiry(expiryTimestamp: bigint): string {
  if (expiryTimestamp === 0n) return "Not delegated";
  if (expiryTimestamp === UINT64_MAX) return "Never (permanent)";
  const ms = Number(expiryTimestamp) * 1000;
  if (!Number.isFinite(ms)) return expiryTimestamp.toString();
  return new Date(ms).toLocaleString();
}

export function AuditorPanel() {
  const { selected, account, chainId, isWrongChain, ensureSdk } = useWallet();

  // Grant / revoke state (as employer or employee)
  const [delegateInput, setDelegateInput] = useState("");
  const [expiryHours, setExpiryHours] = useState("2");
  const [status, setStatus] = useState<DelegationStatus | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [manageAction, setManageAction] = useState<ActionResult>({ status: "idle" });

  // Auditor view state (as delegated reader)
  const [delegatorInput, setDelegatorInput] = useState("");
  const [loadedDelegator, setLoadedDelegator] = useState<`0x${string}` | null>(null);
  const [streams, setStreams] = useState<StreamRecord[]>([]);
  const [loadingStreams, setLoadingStreams] = useState(false);
  const [loadError, setLoadError] = useState<UiError | null>(null);
  const [revealed, setRevealed] = useState<Record<string, ClearStreamFigures>>({});
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [revealErrors, setRevealErrors] = useState<Record<string, UiError>>({});

  const clearCachedValues = () => {
    setRevealed({});
    setRevealErrors({});
  };

  // Wipe cached decrypted figures and status whenever wallet/account/chain changes.
  useEffect(() => {
    setStatus(null);
    setManageAction({ status: "idle" });
    setStreams([]);
    setLoadedDelegator(null);
    setLoadError(null);
    setRevealed({});
    setRevealErrors({});
  }, [account, chainId, selected]);

  const ready = Boolean(selected && account && !isWrongChain && PAYROLL_ADDRESS);
  const delegateCheck = validateAddress(delegateInput);
  const delegatorCheck = validateAddress(delegatorInput);

  const checkDelegationStatus = async () => {
    if (!ready || !account || !PAYROLL_ADDRESS || !delegateCheck.address) return;
    setCheckingStatus(true);
    setManageAction({ status: "idle" });
    try {
      const sdk = ensureSdk();
      const next = await sdk.delegations.getStatus({
        contractAddress: PAYROLL_ADDRESS,
        delegatorAddress: account,
        delegateAddress: delegateCheck.address,
      });
      setStatus(next);
    } catch (err) {
      setManageAction({
        status: "error",
        error: {
          summary: summarizeDelegationError(err),
          details: formatErrorDetails(err),
        },
      });
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleGrant = async () => {
    if (!ready || !account || !PAYROLL_ADDRESS || !delegateCheck.address) return;
    if (delegateCheck.address.toLowerCase() === account.toLowerCase()) {
      setManageAction({
        status: "error",
        error: {
          summary: "You cannot delegate decryption access to your own wallet.",
          details: "Choose a different auditor wallet address.",
        },
      });
      return;
    }

    setManageAction({ status: "busy", label: "Granting…" });
    try {
      const sdk = ensureSdk();
      const expirationDate = new Date(Date.now() + Number(expiryHours) * 3_600_000);
      const res = await sdk.delegations.delegateDecryption({
        contractAddress: PAYROLL_ADDRESS,
        delegateAddress: delegateCheck.address,
        expirationDate,
      });
      setManageAction({ status: "success", label: "Access granted", txHash: res.txHash });
      const next = await sdk.delegations.getStatus({
        contractAddress: PAYROLL_ADDRESS,
        delegatorAddress: account,
        delegateAddress: delegateCheck.address,
      });
      setStatus(next);
    } catch (err) {
      setManageAction({
        status: "error",
        error: {
          summary: summarizeDelegationError(err),
          details: formatErrorDetails(err),
        },
      });
    }
  };

  const handleRevoke = async () => {
    if (!ready || !account || !PAYROLL_ADDRESS || !delegateCheck.address) return;
    setManageAction({ status: "busy", label: "Revoking…" });
    try {
      const sdk = ensureSdk();
      const res = await sdk.delegations.revokeDelegation({
        contractAddress: PAYROLL_ADDRESS,
        delegateAddress: delegateCheck.address,
      });
      clearCachedValues();
      setManageAction({ status: "success", label: "Access revoked", txHash: res.txHash });
      const next = await sdk.delegations.getStatus({
        contractAddress: PAYROLL_ADDRESS,
        delegatorAddress: account,
        delegateAddress: delegateCheck.address,
      });
      setStatus(next);
    } catch (err) {
      setManageAction({
        status: "error",
        error: {
          summary: summarizeDelegationError(err),
          details: formatErrorDetails(err),
        },
      });
    }
  };

  const handleLoadDelegated = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!delegatorCheck.address) return;
    setLoadingStreams(true);
    setLoadError(null);
    clearCachedValues();

    try {
      const all = await fetchAllStreams();
      const target = delegatorCheck.address.toLowerCase();
      const matching = all.filter(
        (s) => s.employer.toLowerCase() === target || s.employee.toLowerCase() === target,
      );
      setLoadedDelegator(delegatorCheck.address);
      setStreams(matching);
    } catch (err) {
      setLoadError({
        summary: "Could not load streams for this delegator address.",
        details: formatErrorDetails(err),
      });
    } finally {
      setLoadingStreams(false);
    }
  };

  const handleDelegatedReveal = async (stream: StreamRecord) => {
    if (!ready || !loadedDelegator) return;
    const key = stream.id.toString();
    setRevealingId(key);
    setRevealErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });

    try {
      const sdk = ensureSdk();
      const clear = await delegatedDecryptStreamFigures(sdk, stream, loadedDelegator);
      setRevealed((prev) => ({ ...prev, [key]: clear }));
    } catch (err) {
      const summary =
        err instanceof DelegationNotPropagatedError
          ? "Delegation is still propagating across the network. Wait a few seconds and retry."
          : isUserRejectedError(err)
            ? "Permit signature was cancelled in your wallet."
            : "Access denied: no active delegation allows this wallet to decrypt this stream.";
      setRevealErrors((prev) => ({
        ...prev,
        [key]: { summary, details: formatErrorDetails(err) },
      }));
    } finally {
      setRevealingId(null);
    }
  };

  const hasCached = Object.keys(revealed).length > 0;

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      <div className="glass-card setup-card">
        <div className="section-header" style={{ marginBottom: "6px" }}>
          <div>
            <h3 className="section-title" style={{ fontSize: "1.12rem" }}>
              Delegate read-only access
            </h3>
            <p className="section-desc">
              Grant an auditor expiring decryption access without letting them move funds. An
              employer&apos;s delegation covers every stream of theirs in this payroll contract.
            </p>
          </div>
          <span className="pill pill--brass">
            <ShieldIcon width={12} height={12} />
            Read-only
          </span>
        </div>

        <div className="setup-controls">
          <label className="field">
            <span className="field-label">Auditor wallet address</span>
            <input
              type="text"
              className="glass-input mono"
              value={delegateInput}
              onChange={(e) => {
                setDelegateInput(e.target.value);
                setStatus(null);
              }}
              placeholder="0x…"
              disabled={!ready || manageAction.status === "busy"}
              autoComplete="off"
            />
            {delegateCheck.error && <span className="field-error">{delegateCheck.error}</span>}
          </label>

          <label className="field">
            <span className="field-label">Access expires in</span>
            <select
              className="glass-input"
              value={expiryHours}
              onChange={(e) => setExpiryHours(e.target.value)}
              disabled={!ready || manageAction.status === "busy"}
            >
              {EXPIRY_OPTIONS.map((opt) => (
                <option key={opt.hours} value={String(opt.hours)}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {!account && (
          <p className="muted" style={{ fontSize: "0.86rem", margin: 0 }}>
            Connect an employer or employee wallet to manage auditor delegations.
          </p>
        )}
        {account && isWrongChain && (
          <p className="muted" style={{ fontSize: "0.86rem", margin: 0 }}>
            Switch to BSC Testnet (chain {CHAIN_ID}) to manage delegations.
          </p>
        )}

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => void checkDelegationStatus()}
            disabled={!ready || !delegateCheck.address || checkingStatus || manageAction.status === "busy"}
          >
            {checkingStatus ? "Checking…" : "Check status"}
          </button>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() => void handleGrant()}
            disabled={!ready || !delegateCheck.address || manageAction.status === "busy"}
          >
            {manageAction.status === "busy" && manageAction.label === "Granting…"
              ? "Granting…"
              : "Grant access"}
          </button>
          <button
            type="button"
            className="btn btn--danger btn--sm"
            onClick={() => void handleRevoke()}
            disabled={!ready || !delegateCheck.address || manageAction.status === "busy"}
          >
            {manageAction.status === "busy" && manageAction.label === "Revoking…"
              ? "Revoking…"
              : "Revoke access"}
          </button>
        </div>

        {status && (
          <div className="rate-preview">
            <div className="rate-preview-row">
              <span className="muted">Delegation status</span>
              <span className={`pill ${status.isActive ? "pill--green" : "pill--slate"}`}>
                <span className={`dot ${status.isActive ? "dot--green" : "dot--slate"}`} />
                {status.isActive ? "Active" : "Inactive"}
              </span>
            </div>
            <div className="rate-preview-row">
              <span className="muted">Expiry</span>
              <span className="mono">{formatExpiry(status.expiryTimestamp)}</span>
            </div>
          </div>
        )}

        {manageAction.status === "success" && manageAction.txHash && (
          <div className="step-feedback">
            <span className="pill pill--green">{manageAction.label}</span>
            <a
              className="mono"
              href={`${BSC_TESTNET_EXPLORER}/tx/${manageAction.txHash}`}
              target="_blank"
              rel="noreferrer"
              style={{ fontSize: "0.78rem" }}
            >
              View tx {shortAddress(manageAction.txHash)}
            </a>
          </div>
        )}

        {manageAction.status === "error" && manageAction.error && (
          <div className="error-box" role="alert" style={{ marginTop: 0 }}>
            <div>{manageAction.error.summary}</div>
            <details>
              <summary style={{ cursor: "pointer", marginTop: "4px", fontSize: "0.74rem" }}>
                Details
              </summary>
              <pre className="error-details mono">{manageAction.error.details}</pre>
            </details>
          </div>
        )}
      </div>

      <form className="glass-card setup-card" onSubmit={(e) => void handleLoadDelegated(e)}>
        <div className="section-header" style={{ marginBottom: "6px" }}>
          <div>
            <h3 className="section-title" style={{ fontSize: "1.12rem" }}>
              Auditor view
            </h3>
            <p className="section-desc">
              Enter the employer or employee address that delegated access to your connected wallet.
            </p>
          </div>
          {hasCached && (
            <button type="button" className="btn btn--sm" onClick={clearCachedValues}>
              <LockIcon width={13} height={13} />
              Clear cached values
            </button>
          )}
        </div>

        <div className="probe-row">
          <input
            type="text"
            className="glass-input mono"
            value={delegatorInput}
            onChange={(e) => setDelegatorInput(e.target.value)}
            placeholder="Delegator address (0x…)"
            disabled={loadingStreams}
            style={{ maxWidth: "380px" }}
            autoComplete="off"
          />
          <button
            type="submit"
            className="btn btn--primary btn--sm"
            disabled={!delegatorCheck.address || loadingStreams}
          >
            {loadingStreams ? "Loading…" : "Load streams"}
          </button>
        </div>
        {delegatorCheck.error && <span className="field-error">{delegatorCheck.error}</span>}

        {loadError && (
          <div className="error-box" role="alert" style={{ marginTop: 0 }}>
            <div>{loadError.summary}</div>
            <details>
              <summary style={{ cursor: "pointer", marginTop: "4px", fontSize: "0.74rem" }}>
                Details
              </summary>
              <pre className="error-details mono">{loadError.details}</pre>
            </details>
          </div>
        )}

        {loadedDelegator && streams.length === 0 && !loadingStreams && (
          <div className="empty-state">
            No streams found for delegator{" "}
            <span className="mono">{shortAddress(loadedDelegator)}</span>.
          </div>
        )}

        {streams.length > 0 && (
          <div className="stream-list">
            {streams.map((stream) => {
              const key = stream.id.toString();
              const clear = revealed[key];
              const isRevealing = revealingId === key;
              const err = revealErrors[key];
              const roleLabel =
                loadedDelegator &&
                stream.employer.toLowerCase() === loadedDelegator.toLowerCase()
                  ? "employer"
                  : "employee";

              return (
                <article key={key} className="stream-row">
                  <div className="stream-row-top">
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <span className="mono stream-id">Stream #{key}</span>
                      <span className={`pill ${stream.active ? "pill--green" : "pill--brass"}`}>
                        <span className={`dot ${stream.active ? "dot--green" : "dot--brass"}`} />
                        {stream.active ? "Active" : "Paused"}
                      </span>
                      <span className="pill pill--slate">Via {roleLabel}</span>
                    </div>

                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => void handleDelegatedReveal(stream)}
                      disabled={!ready || revealingId !== null}
                    >
                      <EyeIcon width={13} height={13} />
                      {isRevealing ? "Decrypting…" : clear ? "Re-verify reveal" : "Reveal (delegated)"}
                    </button>
                  </div>

                  <div className="stream-row-grid">
                    <div className="stream-metric">
                      <span className="health-label">Monthly rate (30d)</span>
                      {clear ? (
                        <span className="mono metric-clear">
                          {formatTokenAmount(clear.rate * SECONDS_PER_MONTH)} USDC
                        </span>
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
                  </div>

                  <div className="muted" style={{ fontSize: "0.74rem" }}>
                    Last checkpoint: {formatCheckpointTime(stream.lastCheckpoint)}
                  </div>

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
      </form>
    </div>
  );
}
