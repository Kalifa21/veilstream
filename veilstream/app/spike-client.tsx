"use client";

import type { ZamaSDK } from "@zama-fhe/sdk";
import {
  BrowserProvider,
  Contract,
  JsonRpcProvider,
  ZeroAddress,
  getAddress,
  isAddress,
  type Eip1193Provider,
} from "ethers";
import { useCallback, useEffect, useRef, useState } from "react";
import { CHAIN_ID, PAYROLL_ADDRESS, TOKEN_ADDRESS } from "../lib/contracts";
import { createSdk, encryptRate } from "../lib/zamaEncrypt";

const MAX_RATE = 1_000_000_000n;
const BSC_TESTNET_HEX = "0x61";
const BSC_TESTNET_RPC = "https://bsc-testnet.bnbchain.org";
const PAYROLL_ABI = [
  "function createStream(address employee, bytes32 encryptedRate, bytes inputProof) returns (uint256)",
];

type Stage =
  | "idle"
  | "preparing keys"
  | "encrypting"
  | "simulating"
  | "waiting for wallet"
  | "confirming"
  | "success"
  | "error";

interface WalletEvents {
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
}

type WalletProvider = Eip1193Provider & WalletEvents;

interface Eip6963ProviderInfo {
  uuid: string;
  name: string;
  icon: string;
  rdns: string;
}

interface Eip6963ProviderDetail {
  info: Eip6963ProviderInfo;
  provider: WalletProvider;
}

interface Eip6963AnnounceEvent extends Event {
  detail: Eip6963ProviderDetail;
}

interface WindowWithEthereum {
  ethereum?: WalletProvider;
}

function formatError(err: unknown): string {
  if (err instanceof Error) {
    const record = err as Error & { code?: unknown; cause?: unknown };
    const lines = [
      `message: ${record.message}`,
      record.code !== undefined ? `code: ${String(record.code)}` : null,
      record.cause !== undefined ? `cause: ${formatError(record.cause)}` : null,
    ].filter((line): line is string => line !== null);
    return lines.join("\n");
  }
  return String(err);
}

function parseChainId(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const parsed = Number.parseInt(raw, raw.startsWith("0x") ? 16 : 10);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function SpikeClient() {
  const [wallets, setWallets] = useState<Eip6963ProviderDetail[]>([]);
  const [selected, setSelected] = useState<Eip6963ProviderDetail | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [employee, setEmployee] = useState("");
  const [rateInput, setRateInput] = useState("385");
  const [stage, setStage] = useState<Stage>("idle");
  const [txHash, setTxHash] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [ticks, setTicks] = useState(0);

  const sdkRef = useRef<ZamaSDK | null>(null);

  const terminateSdk = useCallback(() => {
    if (sdkRef.current) {
      sdkRef.current.terminate();
      sdkRef.current = null;
    }
  }, []);

  // Main-thread responsiveness indicator (confirms worker offload doesn't freeze UI).
  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const loop = (now: number) => {
      setTicks(Math.floor((now - start) / 100));
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Discover EIP-6963 wallets, falling back to window.ethereum only if none announce.
  useEffect(() => {
    const found = new Map<string, Eip6963ProviderDetail>();

    const onAnnounce = (event: Event) => {
      const detail = (event as Eip6963AnnounceEvent).detail;
      if (!detail?.info?.uuid || !detail.provider) return;
      found.set(detail.info.uuid, detail);
      setWallets(Array.from(found.values()));
    };

    window.addEventListener("eip6963:announceProvider", onAnnounce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));

    const timer = window.setTimeout(() => {
      if (found.size === 0) {
        const fallback = (window as unknown as WindowWithEthereum).ethereum;
        if (fallback) {
          setWallets([
            {
              info: {
                uuid: "fallback-window-ethereum",
                name: "Injected Wallet (window.ethereum)",
                icon: "",
                rdns: "window.ethereum",
              },
              provider: fallback,
            },
          ]);
        }
      }
    }, 300);

    return () => {
      window.removeEventListener("eip6963:announceProvider", onAnnounce);
      window.clearTimeout(timer);
      terminateSdk();
    };
  }, [terminateSdk]);

  // Terminate and reset SDK on account or chain change.
  useEffect(() => {
    const provider = selected?.provider;
    if (!provider?.on) return;

    const onAccountsChanged = (accounts: unknown) => {
      terminateSdk();
      setStage("idle");
      const list = Array.isArray(accounts) ? accounts : [];
      const next = typeof list[0] === "string" && isAddress(list[0]) ? getAddress(list[0]) : null;
      setAccount(next);
      if (next) setEmployee(next);
    };

    const onChainChanged = (nextChain: unknown) => {
      terminateSdk();
      setStage("idle");
      setChainId(parseChainId(nextChain));
    };

    provider.on("accountsChanged", onAccountsChanged);
    provider.on("chainChanged", onChainChanged);
    return () => {
      provider.removeListener?.("accountsChanged", onAccountsChanged);
      provider.removeListener?.("chainChanged", onChainChanged);
    };
  }, [selected, terminateSdk]);

  const connect = async (detail: Eip6963ProviderDetail) => {
    setErrorText(null);
    setTxHash(null);
    terminateSdk();
    setSelected(detail);
    try {
      const accounts = (await detail.provider.request({
        method: "eth_requestAccounts",
      })) as string[];
      const addr = accounts[0] && isAddress(accounts[0]) ? getAddress(accounts[0]) : null;
      const rawChain = await detail.provider.request({ method: "eth_chainId" });
      setAccount(addr);
      if (addr) setEmployee(addr);
      setChainId(parseChainId(rawChain));
    } catch (err) {
      setErrorText(formatError(err));
    }
  };

  const switchToBscTestnet = async () => {
    if (!selected) return;
    setErrorText(null);
    try {
      await selected.provider.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: BSC_TESTNET_HEX }],
      });
    } catch (err) {
      const code = (err as { code?: number })?.code;
      if (code === 4902) {
        await selected.provider.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: BSC_TESTNET_HEX,
              chainName: "BNB Smart Chain Testnet",
              nativeCurrency: { name: "tBNB", symbol: "tBNB", decimals: 18 },
              rpcUrls: ["https://bsc-testnet.bnbchain.org"],
              blockExplorerUrls: ["https://testnet.bscscan.com"],
            },
          ],
        });
      } else {
        setErrorText(formatError(err));
      }
    }
  };

  const handleCreateStream = async () => {
    setErrorText(null);
    setTxHash(null);

    try {
      if (!selected || !account) throw new Error("Connect a wallet first.");
      if (!PAYROLL_ADDRESS) throw new Error("NEXT_PUBLIC_PAYROLL_ADDRESS is missing or invalid.");
      if (chainId !== CHAIN_ID) throw new Error(`Switch to BSC Testnet (chain ${CHAIN_ID}).`);

      const trimmedEmployee = employee.trim();
      if (!isAddress(trimmedEmployee)) throw new Error("Invalid employee address.");
      const normalizedEmployee = getAddress(trimmedEmployee);
      if (normalizedEmployee === ZeroAddress) throw new Error("Employee cannot be the zero address.");

      if (!/^\d+$/.test(rateInput.trim())) throw new Error("Rate must be a positive integer.");
      const rate = BigInt(rateInput.trim());
      if (rate <= 0n || rate > MAX_RATE) {
        throw new Error(`Rate must be between 1 and ${MAX_RATE.toString()}.`);
      }

      setStage("preparing keys");
      if (!sdkRef.current) {
        sdkRef.current = createSdk(selected.provider);
      }

      setStage("encrypting");
      const { handle, inputProof } = await encryptRate(sdkRef.current, selected.provider, rate);

      const readProvider = new JsonRpcProvider(BSC_TESTNET_RPC, CHAIN_ID);
      const readContract = new Contract(PAYROLL_ADDRESS, PAYROLL_ABI, readProvider);

      setStage("simulating");
      await readContract.createStream.staticCall(normalizedEmployee, handle, inputProof, {
        from: account,
      });
      const estimatedGas = await readContract.createStream.estimateGas(
        normalizedEmployee,
        handle,
        inputProof,
        { from: account },
      );
      const gasLimit = (estimatedGas * 120n) / 100n;

      const browser = new BrowserProvider(selected.provider);
      const signer = await browser.getSigner();
      const contract = new Contract(PAYROLL_ADDRESS, PAYROLL_ABI, signer);

      setStage("waiting for wallet");
      const tx = (await contract.createStream(normalizedEmployee, handle, inputProof, {
        gasLimit,
      })) as {
        hash: string;
      };
      setTxHash(tx.hash);

      setStage("confirming");
      const receipt = await readProvider.waitForTransaction(tx.hash);
      if (!receipt || receipt.status !== 1) {
        throw new Error(`Transaction failed or was dropped: ${tx.hash}`);
      }
      setStage("success");
    } catch (err) {
      setStage("error");
      setErrorText(formatError(err));
    }
  };

  const wrongChain = selected !== null && chainId !== CHAIN_ID;
  const busy =
    stage === "preparing keys" ||
    stage === "encrypting" ||
    stage === "simulating" ||
    stage === "waiting for wallet" ||
    stage === "confirming";

  return (
    <main style={{ maxWidth: 680 }}>
      <h1>VeilStream P0-6 Browser Spike</h1>
      <p style={{ color: "#A1A1AA" }}>
        Bare check: EIP-6963 connect → Web Worker encrypt → <code>staticCall</code> →{" "}
        <code>createStream</code>. First run downloads large FHE keys and WASM.
      </p>

      <section style={{ border: "1px solid #333", padding: "1rem", marginBottom: "1rem" }}>
        <div>
          UI thread heartbeat: <strong>{(ticks / 10).toFixed(1)}s</strong> (should keep ticking
          during encryption)
        </div>
        <div>Chain: {chainId ?? "disconnected"} (required: {CHAIN_ID})</div>
        <div>Payroll: {PAYROLL_ADDRESS ?? "MISSING NEXT_PUBLIC_PAYROLL_ADDRESS"}</div>
        <div>Token: {TOKEN_ADDRESS}</div>
        <div>Account: {account ?? "none"}</div>
      </section>

      <section style={{ border: "1px solid #333", padding: "1rem", marginBottom: "1rem" }}>
        <h2>1. Connect wallet</h2>
        {wallets.length === 0 ? (
          <p>No wallets detected yet. Install MetaMask or Rabby.</p>
        ) : (
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {wallets.map((w) => (
              <button
                key={w.info.uuid}
                type="button"
                onClick={() => void connect(w)}
                style={{ padding: "0.5rem 0.9rem", cursor: "pointer" }}
              >
                {selected?.info.uuid === w.info.uuid ? "✓ " : ""}
                {w.info.name}
              </button>
            ))}
          </div>
        )}
        {wrongChain && (
          <div style={{ marginTop: "0.75rem" }}>
            <button
              type="button"
              onClick={() => void switchToBscTestnet()}
              style={{ padding: "0.5rem 0.9rem", cursor: "pointer" }}
            >
              Switch to BSC Testnet ({CHAIN_ID})
            </button>
          </div>
        )}
      </section>

      <section style={{ border: "1px solid #333", padding: "1rem", marginBottom: "1rem" }}>
        <h2>2. Encrypt &amp; createStream</h2>
        <div style={{ display: "grid", gap: "0.5rem", marginBottom: "0.75rem" }}>
          <label>
            Employee address:{" "}
            <input
              type="text"
              value={employee}
              onChange={(e) => setEmployee(e.target.value)}
              style={{ width: "100%", padding: "0.4rem" }}
            />
          </label>
          <label>
            Rate (base units / second, e.g. 385):{" "}
            <input
              type="text"
              value={rateInput}
              onChange={(e) => setRateInput(e.target.value)}
              style={{ width: "100%", padding: "0.4rem" }}
            />
          </label>
        </div>
        <button
          type="button"
          onClick={() => void handleCreateStream()}
          disabled={!account || wrongChain || busy}
          style={{ padding: "0.5rem 1rem", cursor: "pointer" }}
        >
          {busy ? stage : "Create Stream"}
        </button>
        <p>
          Stage: <strong>{stage}</strong>
        </p>
        {txHash && (
          <p>
            Tx:{" "}
            <a
              href={`https://testnet.bscscan.com/tx/${txHash}`}
              target="_blank"
              rel="noreferrer"
              style={{ color: "#F0B90B" }}
            >
              {txHash}
            </a>
          </p>
        )}
        {errorText && (
          <pre
            style={{
              background: "#1f1215",
              color: "#FCA5A5",
              padding: "0.75rem",
              overflowX: "auto",
              whiteSpace: "pre-wrap",
            }}
          >
            {errorText}
          </pre>
        )}
      </section>
    </main>
  );
}
