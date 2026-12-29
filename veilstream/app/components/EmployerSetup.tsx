"use client";

import { Contract, JsonRpcProvider, ZeroHash, formatUnits, parseUnits } from "ethers";
import { useCallback, useEffect, useState } from "react";
import { USDC_ABI, WRAPPER_ABI } from "../../lib/abis";
import { CHAIN_ID, PAYROLL_ADDRESS, TOKEN_ADDRESS } from "../../lib/contracts";
import { runContractWrite, type TxStage } from "../../lib/tx";
import {
  BSC_TESTNET_EXPLORER,
  BSC_TESTNET_RPC,
  formatErrorDetails,
  isUserRejectedError,
  shortAddress,
} from "../../lib/wallet";
import { CheckIcon, RefreshIcon } from "./Icons";
import { useWallet } from "./WalletContext";

type StepId = "mint" | "approve" | "wrap" | "operator";

interface StepState {
  status: "idle" | TxStage | "success" | "error";
  txHash?: string;
  errorSummary?: string;
  errorDetails?: string;
}

interface SetupSnapshot {
  underlying: string;
  decimals: number;
  usdcBalance: bigint;
  allowance: bigint;
  isOperator: boolean;
  hasConfidentialBalance: boolean;
}

const AMOUNT_RE = /^\d+(?:\.\d{1,6})?$/;
const IDLE_STEP: StepState = { status: "idle" };

function parseTokenAmount(raw: string, decimals: number): bigint | null {
  const trimmed = raw.trim();
  if (!AMOUNT_RE.test(trimmed)) return null;
  try {
    const units = parseUnits(trimmed, decimals);
    return units > 0n ? units : null;
  } catch {
    return null;
  }
}

export function EmployerSetup() {
  const { selected, account, isWrongChain } = useWallet();
  const [amountInput, setAmountInput] = useState("1000");
  const [expiryDays, setExpiryDays] = useState("30");
  const [snapshot, setSnapshot] = useState<SetupSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyStep, setBusyStep] = useState<StepId | null>(null);
  const [steps, setSteps] = useState<Record<StepId, StepState>>({
    mint: IDLE_STEP,
    approve: IDLE_STEP,
    wrap: IDLE_STEP,
    operator: IDLE_STEP,
  });

  const refreshStatus = useCallback(async () => {
    if (!account) {
      setSnapshot(null);
      setLoadError(null);
      return;
    }

    setLoading(true);
    setLoadError(null);
    const provider = new JsonRpcProvider(BSC_TESTNET_RPC, CHAIN_ID);
    try {
      const wrapper = new Contract(TOKEN_ADDRESS, WRAPPER_ABI, provider);
      const underlying = (await wrapper.underlying()) as string;
      const usdc = new Contract(underlying, USDC_ABI, provider);

      const [decimalsRaw, usdcBalance, allowance, isOperator, balanceHandle] = await Promise.all([
        usdc.decimals() as Promise<bigint>,
        usdc.balanceOf(account) as Promise<bigint>,
        usdc.allowance(account, TOKEN_ADDRESS) as Promise<bigint>,
        PAYROLL_ADDRESS
          ? (wrapper.isOperator(account, PAYROLL_ADDRESS) as Promise<boolean>)
          : Promise.resolve(false),
        wrapper.confidentialBalanceOf(account) as Promise<string>,
      ]);

      setSnapshot({
        underlying,
        decimals: Number(decimalsRaw),
        usdcBalance,
        allowance,
        isOperator,
        hasConfidentialBalance: balanceHandle !== ZeroHash,
      });
    } catch (err) {
      setLoadError(formatErrorDetails(err));
    } finally {
      provider.destroy();
      setLoading(false);
    }
  }, [account]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const parsedAmount = parseTokenAmount(amountInput, snapshot?.decimals ?? 6);
  const ready = Boolean(selected && account && !isWrongChain && PAYROLL_ADDRESS);

  const setStepState = (id: StepId, next: StepState) => {
    setSteps((prev) => ({ ...prev, [id]: next }));
  };

  const runStep = async (id: StepId) => {
    if (!ready || !selected || !account || !PAYROLL_ADDRESS) return;
    if (id !== "operator" && !parsedAmount) {
      setStepState(id, {
        status: "error",
        errorSummary: "Enter a positive amount with up to 6 decimal places.",
        errorDetails: `Invalid amount input: "${amountInput}"`,
      });
      return;
    }

    setBusyStep(id);
    setStepState(id, { status: "simulating" });

    try {
      const underlying = snapshot?.underlying;
      if ((id === "mint" || id === "approve") && !underlying) {
        throw new Error("Could not read USDCMock address yet. Click Refresh first.");
      }

      const txHash =
        id === "mint"
          ? await runContractWrite({
              walletProvider: selected.provider,
              signerAccount: account,
              contractAddress: underlying!,
              abi: USDC_ABI,
              method: "mint",
              args: [account, parsedAmount!],
              onStage: (stage) => setStepState(id, { status: stage }),
            })
          : id === "approve"
            ? await runContractWrite({
                walletProvider: selected.provider,
                signerAccount: account,
                contractAddress: underlying!,
                abi: USDC_ABI,
                method: "approve",
                args: [TOKEN_ADDRESS, parsedAmount!],
                onStage: (stage) => setStepState(id, { status: stage }),
              })
            : id === "wrap"
              ? await runContractWrite({
                  walletProvider: selected.provider,
                  signerAccount: account,
                  contractAddress: TOKEN_ADDRESS,
                  abi: WRAPPER_ABI,
                  method: "wrap",
                  args: [account, parsedAmount!],
                  onStage: (stage) => setStepState(id, { status: stage }),
                })
              : await runContractWrite({
                  walletProvider: selected.provider,
                  signerAccount: account,
                  contractAddress: TOKEN_ADDRESS,
                  abi: WRAPPER_ABI,
                  method: "setOperator",
                  args: [
                    PAYROLL_ADDRESS,
                    BigInt(Math.floor(Date.now() / 1000) + Number(expiryDays) * 86_400),
                  ],
                  onStage: (stage) => setStepState(id, { status: stage }),
                });

      setStepState(id, { status: "success", txHash });
      await refreshStatus();
    } catch (err) {
      const summary = isUserRejectedError(err)
        ? "Transaction was cancelled in your wallet."
        : "Transaction could not complete.";
      setStepState(id, {
        status: "error",
        errorSummary: summary,
        errorDetails: formatErrorDetails(err),
      });
    } finally {
      setBusyStep(null);
    }
  };

  const decimals = snapshot?.decimals ?? 6;
  const hasFunds = snapshot !== null && parsedAmount !== null && snapshot.usdcBalance >= parsedAmount;
  const hasAllowance =
    snapshot !== null && parsedAmount !== null && snapshot.allowance >= parsedAmount;
  const hasWrapped = snapshot?.hasConfidentialBalance ?? false;
  const operatorReady = snapshot?.isOperator ?? false;

  const renderStepFooter = (id: StepId) => {
    const step = steps[id];
    if (step.status === "success" && step.txHash) {
      return (
        <div className="step-feedback">
          <span className="pill pill--green">Confirmed</span>
          <a
            className="mono"
            href={`${BSC_TESTNET_EXPLORER}/tx/${step.txHash}`}
            target="_blank"
            rel="noreferrer"
            style={{ fontSize: "0.78rem" }}
          >
            {shortAddress(step.txHash)}
          </a>
        </div>
      );
    }
    if (step.status === "error") {
      return (
        <div className="error-box" style={{ marginTop: "8px" }}>
          <div>{step.errorSummary}</div>
          {step.errorDetails && (
            <details>
              <summary style={{ cursor: "pointer", marginTop: "4px", fontSize: "0.74rem" }}>
                Details
              </summary>
              <pre className="error-details mono">{step.errorDetails}</pre>
            </details>
          )}
        </div>
      );
    }
    if (step.status === "simulating" || step.status === "waiting for wallet" || step.status === "confirming") {
      return (
        <div className="step-feedback">
          <span className="pill pill--brass">{step.status}…</span>
        </div>
      );
    }
    return null;
  };

  const stepItems: Array<{
    id: StepId;
    index: number;
    title: string;
    desc: string;
    meta: string;
    done: boolean;
    cta: string;
  }> = [
    {
      id: "mint",
      index: 1,
      title: "Mint test USDC",
      desc: "Get mock USDCMock on BSC Testnet to fund payroll.",
      meta: snapshot
        ? `Balance: ${formatUnits(snapshot.usdcBalance, decimals)} USDC`
        : "Balance: —",
      done: hasFunds,
      cta: `Mint ${parsedAmount ? amountInput.trim() : "USDC"}`,
    },
    {
      id: "approve",
      index: 2,
      title: "Approve wrapper",
      desc: "Allow cUSDCMock to move your public USDCMock when wrapping.",
      meta: snapshot
        ? `Allowance: ${formatUnits(snapshot.allowance, decimals)} USDC`
        : "Allowance: —",
      done: hasAllowance,
      cta: `Approve ${parsedAmount ? amountInput.trim() : "USDC"}`,
    },
    {
      id: "wrap",
      index: 3,
      title: "Wrap to cUSDCMock",
      desc: "Convert public USDC into encrypted cUSDC. Wrap amounts are public — wrap a lump sum covering multiple employees.",
      meta: snapshot
        ? hasWrapped
          ? "cUSDC balance: Encrypted (funded)"
          : "cUSDC balance: Empty"
        : "cUSDC balance: —",
      done: hasWrapped,
      cta: `Wrap ${parsedAmount ? amountInput.trim() : "USDC"}`,
    },
    {
      id: "operator",
      index: 4,
      title: "Authorize payroll contract",
      desc: "Grant the payroll contract temporary permission to stream cUSDC when employees claim.",
      meta: snapshot
        ? operatorReady
          ? "Operator status: Authorized"
          : "Operator status: Not authorized"
        : "Operator status: —",
      done: operatorReady,
      cta: `Authorize (${expiryDays}d)`,
    },
  ];

  const allDone = hasWrapped && operatorReady;

  return (
    <div className="glass-card setup-card">
      <div className="section-header" style={{ marginBottom: "10px" }}>
        <div>
          <h3 className="section-title" style={{ fontSize: "1.12rem" }}>
            Employer setup checklist
          </h3>
          <p className="section-desc">
            Prepare a fresh wallet in four steps before creating encrypted salary streams.
          </p>
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          <span className={`pill ${allDone ? "pill--green" : "pill--brass"}`}>
            <span className={`dot ${allDone ? "dot--green" : "dot--brass"}`} />
            {allDone ? "Ready to stream" : "Setup needed"}
          </span>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => void refreshStatus()}
            disabled={!account || loading}
          >
            <RefreshIcon width={14} height={14} />
            {loading ? "Checking…" : "Refresh"}
          </button>
        </div>
      </div>

      <div className="setup-controls">
        <label className="field">
          <span className="field-label">Amount (USDCMock, max 6 decimals)</span>
          <input
            type="text"
            inputMode="decimal"
            className="glass-input mono"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            placeholder="1000"
            disabled={!ready || busyStep !== null}
          />
          {!parsedAmount && amountInput.trim() !== "" && (
            <span className="field-error">Enter a positive number with up to 6 decimals.</span>
          )}
        </label>

        <label className="field">
          <span className="field-label">Operator authorization expiry</span>
          <select
            className="glass-input"
            value={expiryDays}
            onChange={(e) => setExpiryDays(e.target.value)}
            disabled={!ready || busyStep !== null}
          >
            <option value="7">7 days</option>
            <option value="30">30 days</option>
            <option value="90">90 days</option>
          </select>
        </label>
      </div>

      {!account && (
        <p className="muted" style={{ fontSize: "0.86rem", margin: "12px 0 0" }}>
          Connect a wallet from the top bar to load balances and complete setup.
        </p>
      )}
      {account && isWrongChain && (
        <p className="muted" style={{ fontSize: "0.86rem", margin: "12px 0 0" }}>
          Switch to BSC Testnet (chain {CHAIN_ID}) to run employer setup transactions.
        </p>
      )}

      {loadError && (
        <div className="error-box" style={{ marginTop: "12px" }}>
          <div>Could not read token status from BSC Testnet RPC.</div>
          <details>
            <summary style={{ cursor: "pointer", marginTop: "4px", fontSize: "0.74rem" }}>
              Details
            </summary>
            <pre className="error-details mono">{loadError}</pre>
          </details>
        </div>
      )}

      <div className="setup-steps">
        {stepItems.map((item) => {
          const isBusy = busyStep === item.id;
          const disabled =
            !ready ||
            busyStep !== null ||
            (item.id !== "operator" && !parsedAmount) ||
            (item.id === "mint" && !snapshot?.underlying) ||
            (item.id === "approve" && !snapshot?.underlying);

          return (
            <div
              key={item.id}
              className={`setup-step ${item.done ? "setup-step--done" : ""}`}
            >
              <div className="setup-step-main">
                <span className={`step-index ${item.done ? "step-index--done" : ""}`}>
                  {item.done ? <CheckIcon width={14} height={14} /> : item.index}
                </span>
                <div className="setup-step-body">
                  <div className="setup-step-head">
                    <h4>{item.title}</h4>
                    <span className="mono setup-step-meta">{item.meta}</span>
                  </div>
                  <p>{item.desc}</p>
                  {renderStepFooter(item.id)}
                </div>
              </div>
              <button
                type="button"
                className={`btn btn--sm ${item.done ? "" : "btn--primary"}`}
                onClick={() => void runStep(item.id)}
                disabled={disabled}
              >
                {isBusy ? `${steps[item.id].status}…` : item.cta}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
