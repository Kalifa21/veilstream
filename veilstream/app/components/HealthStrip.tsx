"use client";

import { JsonRpcProvider } from "ethers";
import { useEffect, useState } from "react";
import { CHAIN_ID, PAYROLL_ADDRESS, TOKEN_ADDRESS } from "../../lib/contracts";
import {
  BSC_TESTNET_EXPLORER,
  BSC_TESTNET_RPC,
  isRequiredChain,
  shortAddress,
} from "../../lib/wallet";
import { useWallet } from "./WalletContext";

type CodeCheck =
  | { state: "missing" }
  | { state: "checking" }
  | { state: "found"; bytes: number }
  | { state: "empty" }
  | { state: "error" };

export function HealthStrip() {
  const { chainId, account, sdkStatus } = useWallet();
  const [codeCheck, setCodeCheck] = useState<CodeCheck>(
    PAYROLL_ADDRESS ? { state: "checking" } : { state: "missing" },
  );

  useEffect(() => {
    if (!PAYROLL_ADDRESS) {
      setCodeCheck({ state: "missing" });
      return;
    }

    let cancelled = false;
    const provider = new JsonRpcProvider(BSC_TESTNET_RPC, CHAIN_ID);

    provider
      .getCode(PAYROLL_ADDRESS)
      .then((code) => {
        if (cancelled) return;
        const bytes = code.length > 2 ? (code.length - 2) / 2 : 0;
        setCodeCheck(bytes > 0 ? { state: "found", bytes } : { state: "empty" });
      })
      .catch(() => {
        if (!cancelled) setCodeCheck({ state: "error" });
      })
      .finally(() => {
        provider.destroy();
      });

    return () => {
      cancelled = true;
      provider.destroy();
    };
  }, []);

  const chainDot =
    account === null ? "dot--muted" : isRequiredChain(chainId) ? "dot--green" : "dot--danger";
  const chainText =
    account === null
      ? "Disconnected"
      : isRequiredChain(chainId)
        ? `BSC Testnet (${CHAIN_ID})`
        : `Wrong (${chainId ?? "?"})`;

  const codeDot =
    codeCheck.state === "found"
      ? "dot--green"
      : codeCheck.state === "checking"
        ? "dot--muted"
        : "dot--danger";
  const codeText =
    codeCheck.state === "found"
      ? `Verified (${codeCheck.bytes.toLocaleString()} B)`
      : codeCheck.state === "checking"
        ? "Checking…"
        : codeCheck.state === "missing"
          ? "Not configured"
          : codeCheck.state === "empty"
            ? "No code"
            : "RPC error";

  const sdkDot =
    sdkStatus === "ready" ? "dot--green" : sdkStatus === "error" ? "dot--danger" : "dot--muted";

  return (
    <div id="overview" className="health-strip" role="status" aria-label="System health">
      <div className="health-cell">
        <span className="health-label">
          <span className={`dot ${chainDot}`} />
          Chain
        </span>
        <span className="health-value mono">{chainText}</span>
      </div>

      <div className="health-cell">
        <span className="health-label">
          <span className={`dot ${PAYROLL_ADDRESS ? "dot--green" : "dot--danger"}`} />
          Payroll
        </span>
        {PAYROLL_ADDRESS ? (
          <a
            className="health-value mono"
            href={`${BSC_TESTNET_EXPLORER}/address/${PAYROLL_ADDRESS}`}
            target="_blank"
            rel="noreferrer"
          >
            {shortAddress(PAYROLL_ADDRESS)}
          </a>
        ) : (
          <span className="health-value mono">Not configured</span>
        )}
      </div>

      <div className="health-cell">
        <span className="health-label">
          <span className={`dot ${codeDot}`} />
          Contract
        </span>
        <span className="health-value mono">{codeText}</span>
      </div>

      <div className="health-cell">
        <span className="health-label">
          <span className="dot dot--green" />
          Token
        </span>
        <a
          className="health-value mono"
          href={`${BSC_TESTNET_EXPLORER}/address/${TOKEN_ADDRESS}`}
          target="_blank"
          rel="noreferrer"
        >
          cUSDCMock ({shortAddress(TOKEN_ADDRESS)})
        </a>
      </div>

      <div className="health-cell">
        <span className="health-label">
          <span className={`dot ${sdkDot}`} />
          SDK
        </span>
        <span className="health-value mono">{sdkStatus}</span>
      </div>
    </div>
  );
}
