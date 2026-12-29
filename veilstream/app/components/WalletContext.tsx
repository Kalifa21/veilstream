"use client";

import type { ZamaSDK } from "@zama-fhe/sdk";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createSdk } from "../../lib/zamaEncrypt";
import {
  detectLegacyProviders,
  formatErrorDetails,
  isRequiredChain,
  isUserRejectedError,
  mergeWallets,
  parseChainId,
  safeNormalizeAddress,
  switchToBscTestnet,
  type Eip6963AnnounceEvent,
  type Eip6963ProviderDetail,
  type WindowWithEthereum,
} from "../../lib/wallet";

export type SdkStatus = "idle" | "ready" | "error";

export interface WalletContextValue {
  wallets: Eip6963ProviderDetail[];
  selected: Eip6963ProviderDetail | null;
  account: `0x${string}` | null;
  chainId: number | null;
  isWrongChain: boolean;
  isConnecting: boolean;
  isSwitching: boolean;
  walletError: { summary: string; details: string } | null;
  sdkStatus: SdkStatus;
  refreshWallets: () => void;
  connect: (detail: Eip6963ProviderDetail) => Promise<void>;
  disconnect: () => void;
  switchChain: () => Promise<void>;
  ensureSdk: () => ZamaSDK;
  clearError: () => void;
}

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [wallets, setWallets] = useState<Eip6963ProviderDetail[]>([]);
  const [selected, setSelected] = useState<Eip6963ProviderDetail | null>(null);
  const [account, setAccount] = useState<`0x${string}` | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const [walletError, setWalletError] = useState<{ summary: string; details: string } | null>(
    null,
  );
  const [sdkStatus, setSdkStatus] = useState<SdkStatus>("idle");

  const sdkRef = useRef<ZamaSDK | null>(null);
  const announcedRef = useRef<Map<string, Eip6963ProviderDetail>>(new Map());

  const syncWallets = useCallback(() => {
    const announced = Array.from(announcedRef.current.values());
    const legacy = detectLegacyProviders(window as unknown as WindowWithEthereum);
    setWallets(mergeWallets(announced, legacy));
  }, []);

  const refreshWallets = useCallback(() => {
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    syncWallets();
  }, [syncWallets]);

  const terminateSdk = useCallback(() => {
    if (sdkRef.current) {
      sdkRef.current.terminate();
      sdkRef.current = null;
    }
    setSdkStatus("idle");
  }, []);

  const clearError = useCallback(() => {
    setWalletError(null);
  }, []);

  // Discover EIP-6963 wallets (MetaMask, Rabby, Zerion, OKX, Coinbase, Trust, etc.)
  // and merge any legacy globals (window.ethereum.providers, window.okxwallet, window.zerionWallet).
  useEffect(() => {
    const found = announcedRef.current;

    const onAnnounce = (event: Event) => {
      const detail = (event as Eip6963AnnounceEvent).detail;
      if (!detail?.info?.uuid || !detail.provider) return;
      found.set(detail.info.uuid, detail);
      syncWallets();
    };

    window.addEventListener("eip6963:announceProvider", onAnnounce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));

    const timer = window.setTimeout(syncWallets, 300);

    return () => {
      window.removeEventListener("eip6963:announceProvider", onAnnounce);
      window.clearTimeout(timer);
      terminateSdk();
    };
  }, [syncWallets, terminateSdk]);

  // Reset SDK whenever the active wallet changes accounts or networks.
  useEffect(() => {
    const provider = selected?.provider;
    if (!provider?.on) return;

    const onAccountsChanged = (accounts: unknown) => {
      terminateSdk();
      setWalletError(null);
      const list = Array.isArray(accounts) ? accounts : [];
      const next = safeNormalizeAddress(list[0]);
      setAccount(next);
      if (!next) {
        setSelected(null);
        setChainId(null);
      }
    };

    const onChainChanged = (nextChain: unknown) => {
      terminateSdk();
      setWalletError(null);
      setChainId(parseChainId(nextChain));
    };

    provider.on("accountsChanged", onAccountsChanged);
    provider.on("chainChanged", onChainChanged);
    return () => {
      provider.removeListener?.("accountsChanged", onAccountsChanged);
      provider.removeListener?.("chainChanged", onChainChanged);
    };
  }, [selected, terminateSdk]);

  const connect = useCallback(
    async (detail: Eip6963ProviderDetail) => {
      setWalletError(null);
      setIsConnecting(true);
      terminateSdk();
      try {
        const accounts = (await detail.provider.request({
          method: "eth_requestAccounts",
        })) as unknown;
        const list = Array.isArray(accounts) ? accounts : [];
        const nextAccount = safeNormalizeAddress(list[0]);
        if (!nextAccount) {
          throw new Error("Wallet did not return a valid account address.");
        }
        const rawChain = await detail.provider.request({ method: "eth_chainId" });
        setSelected(detail);
        setAccount(nextAccount);
        setChainId(parseChainId(rawChain));
      } catch (err) {
        const summary = isUserRejectedError(err)
          ? "Connection request was cancelled in your wallet."
          : "Could not connect to the selected wallet.";
        setWalletError({ summary, details: formatErrorDetails(err) });
      } finally {
        setIsConnecting(false);
      }
    },
    [terminateSdk],
  );

  const disconnect = useCallback(() => {
    terminateSdk();
    setSelected(null);
    setAccount(null);
    setChainId(null);
    setWalletError(null);
  }, [terminateSdk]);

  const switchChain = useCallback(async () => {
    if (!selected) return;
    setWalletError(null);
    setIsSwitching(true);
    try {
      await switchToBscTestnet(selected.provider);
      const rawChain = await selected.provider.request({ method: "eth_chainId" });
      terminateSdk();
      setChainId(parseChainId(rawChain));
    } catch (err) {
      const summary = isUserRejectedError(err)
        ? "Network switch was cancelled in your wallet."
        : "Could not switch your wallet to BSC Testnet (chain 97).";
      setWalletError({ summary, details: formatErrorDetails(err) });
    } finally {
      setIsSwitching(false);
    }
  }, [selected, terminateSdk]);

  const ensureSdk = useCallback((): ZamaSDK => {
    if (!selected) {
      throw new Error("Connect a wallet before initializing the encryption SDK.");
    }
    if (!isRequiredChain(chainId)) {
      throw new Error("Switch to BSC Testnet (chain 97) first.");
    }
    if (!sdkRef.current) {
      try {
        sdkRef.current = createSdk(selected.provider);
        setSdkStatus("ready");
      } catch (err) {
        setSdkStatus("error");
        throw err;
      }
    }
    return sdkRef.current;
  }, [selected, chainId]);

  const isWrongChain = account !== null && !isRequiredChain(chainId);

  return (
    <WalletContext.Provider
      value={{
        wallets,
        selected,
        account,
        chainId,
        isWrongChain,
        isConnecting,
        isSwitching,
        walletError,
        sdkStatus,
        refreshWallets,
        connect,
        disconnect,
        switchChain,
        ensureSdk,
        clearError,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used inside WalletProvider.");
  return ctx;
}
