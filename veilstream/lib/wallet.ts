import { getAddress, isAddress, type Eip1193Provider } from "ethers";
import { CHAIN_ID } from "./contracts";

export const BSC_TESTNET_RPC = "https://bsc-testnet.bnbchain.org";
export const BSC_TESTNET_HEX = "0x61";
export const BSC_TESTNET_EXPLORER = "https://testnet.bscscan.com";

export interface WalletEvents {
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
}

export type WalletProvider = Eip1193Provider &
  WalletEvents & {
    providers?: WalletProvider[];
    isMetaMask?: boolean;
    isRabby?: boolean;
    isZerion?: boolean;
    isOkxWallet?: boolean;
    isOKExWallet?: boolean;
    isCoinbaseWallet?: boolean;
    isTrust?: boolean;
    isPhantom?: boolean;
    isBraveWallet?: boolean;
  };

export interface Eip6963ProviderInfo {
  uuid: string;
  name: string;
  icon: string;
  rdns: string;
}

export interface Eip6963ProviderDetail {
  info: Eip6963ProviderInfo;
  provider: WalletProvider;
}

export interface Eip6963AnnounceEvent extends Event {
  detail: Eip6963ProviderDetail;
}

export interface WindowWithEthereum {
  ethereum?: WalletProvider;
  okxwallet?: WalletProvider;
  zerionWallet?: { ethereum?: WalletProvider };
}

export interface KnownWalletInfo {
  id: string;
  name: string;
  rdnsMatches: readonly string[];
  installUrl: string;
  iconPath: string;
}

/** Common EVM browser wallets that announce via EIP-6963 when installed. */
export const POPULAR_EVM_WALLETS: readonly KnownWalletInfo[] = [
  {
    id: "metamask",
    name: "MetaMask",
    rdnsMatches: ["io.metamask", "io.metamask.flask"],
    installUrl: "https://metamask.io/download/",
    iconPath: "/wallets/metamask.svg",
  },
  {
    id: "rabby",
    name: "Rabby Wallet",
    rdnsMatches: ["io.rabby"],
    installUrl: "https://rabby.io/",
    iconPath: "/wallets/rabby.svg",
  },
  {
    id: "zerion",
    name: "Zerion",
    rdnsMatches: ["io.zerion.wallet"],
    installUrl: "https://zerion.io/download",
    iconPath: "/wallets/zerion.svg",
  },
  {
    id: "okx",
    name: "OKX Wallet",
    rdnsMatches: ["com.okex.wallet", "com.okx.wallet"],
    installUrl: "https://www.okx.com/web3",
    iconPath: "/wallets/okx.svg",
  },
  {
    id: "coinbase",
    name: "Coinbase Wallet",
    rdnsMatches: ["com.coinbase.wallet"],
    installUrl: "https://www.coinbase.com/wallet/downloads",
    iconPath: "/wallets/coinbase.svg",
  },
  {
    id: "trust",
    name: "Trust Wallet",
    rdnsMatches: ["com.trustwallet.app"],
    installUrl: "https://trustwallet.com/download",
    iconPath: "/wallets/trust.svg",
  },
  {
    id: "phantom",
    name: "Phantom",
    rdnsMatches: ["app.phantom"],
    installUrl: "https://phantom.com/download",
    iconPath: "/wallets/phantom.svg",
  },
];

function classifyLegacyProvider(provider: WalletProvider, index: number): Eip6963ProviderDetail {
  if (provider.isRabby) {
    return {
      info: { uuid: `legacy-rabby-${index}`, name: "Rabby Wallet", icon: "", rdns: "io.rabby" },
      provider,
    };
  }
  if (provider.isZerion) {
    return {
      info: {
        uuid: `legacy-zerion-${index}`,
        name: "Zerion",
        icon: "",
        rdns: "io.zerion.wallet",
      },
      provider,
    };
  }
  if (provider.isOkxWallet || provider.isOKExWallet) {
    return {
      info: {
        uuid: `legacy-okx-${index}`,
        name: "OKX Wallet",
        icon: "",
        rdns: "com.okex.wallet",
      },
      provider,
    };
  }
  if (provider.isCoinbaseWallet) {
    return {
      info: {
        uuid: `legacy-coinbase-${index}`,
        name: "Coinbase Wallet",
        icon: "",
        rdns: "com.coinbase.wallet",
      },
      provider,
    };
  }
  if (provider.isTrust) {
    return {
      info: {
        uuid: `legacy-trust-${index}`,
        name: "Trust Wallet",
        icon: "",
        rdns: "com.trustwallet.app",
      },
      provider,
    };
  }
  if (provider.isPhantom) {
    return {
      info: {
        uuid: `legacy-phantom-${index}`,
        name: "Phantom",
        icon: "",
        rdns: "app.phantom",
      },
      provider,
    };
  }
  if (provider.isBraveWallet) {
    return {
      info: {
        uuid: `legacy-brave-${index}`,
        name: "Brave Wallet",
        icon: "",
        rdns: "com.brave.wallet",
      },
      provider,
    };
  }
  if (provider.isMetaMask) {
    return {
      info: {
        uuid: `legacy-metamask-${index}`,
        name: "MetaMask",
        icon: "",
        rdns: "io.metamask",
      },
      provider,
    };
  }
  return {
    info: {
      uuid: `legacy-browser-${index}`,
      name: "Browser Wallet",
      icon: "",
      rdns: "window.ethereum",
    },
    provider,
  };
}

/** Collects fallback providers for wallets not yet announced via EIP-6963. */
export function detectLegacyProviders(win: WindowWithEthereum): Eip6963ProviderDetail[] {
  const results: Eip6963ProviderDetail[] = [];
  const seen = new Set<WalletProvider>();

  const pushUnique = (provider: WalletProvider | undefined, override?: Eip6963ProviderInfo) => {
    if (!provider || seen.has(provider)) return;
    seen.add(provider);
    if (override) {
      results.push({ info: override, provider });
    } else {
      results.push(classifyLegacyProvider(provider, results.length));
    }
  };

  if (Array.isArray(win.ethereum?.providers)) {
    for (const p of win.ethereum.providers) {
      pushUnique(p);
    }
  }
  pushUnique(win.ethereum);

  if (win.okxwallet) {
    pushUnique(win.okxwallet, {
      uuid: "global-okxwallet",
      name: "OKX Wallet",
      icon: "",
      rdns: "com.okex.wallet",
    });
  }
  if (win.zerionWallet?.ethereum) {
    pushUnique(win.zerionWallet.ethereum, {
      uuid: "global-zerion",
      name: "Zerion",
      icon: "",
      rdns: "io.zerion.wallet",
    });
  }

  return results;
}

export function mergeWallets(
  announced: readonly Eip6963ProviderDetail[],
  legacy: readonly Eip6963ProviderDetail[],
): Eip6963ProviderDetail[] {
  const merged = [...announced];
  const existingRdns = new Set(announced.map((w) => w.info.rdns.toLowerCase()));
  const existingNames = new Set(announced.map((w) => w.info.name.toLowerCase()));

  for (const candidate of legacy) {
    const rdns = candidate.info.rdns.toLowerCase();
    const name = candidate.info.name.toLowerCase();
    if (existingRdns.has(rdns) || existingNames.has(name)) continue;
    existingRdns.add(rdns);
    existingNames.add(name);
    merged.push(candidate);
  }
  return merged;
}

export function parseChainId(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const parsed = Number.parseInt(raw, raw.startsWith("0x") ? 16 : 10);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function shortAddress(address: string): string {
  if (address.length < 12) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function safeNormalizeAddress(raw: unknown): `0x${string}` | null {
  if (typeof raw !== "string" || !isAddress(raw)) return null;
  return getAddress(raw) as `0x${string}`;
}

export function isUserRejectedError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const record = err as { code?: unknown; info?: { error?: { code?: unknown } } };
  return (
    record.code === 4001 ||
    record.code === "ACTION_REJECTED" ||
    record.info?.error?.code === 4001
  );
}

export function formatErrorDetails(err: unknown): string {
  if (err instanceof Error) {
    const record = err as Error & { code?: unknown; cause?: unknown };
    const lines = [
      `message: ${record.message}`,
      record.code !== undefined ? `code: ${String(record.code)}` : null,
      record.cause !== undefined ? `cause: ${formatErrorDetails(record.cause)}` : null,
    ].filter((line): line is string => line !== null);
    return lines.join("\n");
  }
  return String(err);
}

export function safeWalletIcon(icon: string): string | null {
  return icon.startsWith("data:image/") ? icon : null;
}

export function resolveWalletIcon(info: Eip6963ProviderInfo): string | null {
  const inline = safeWalletIcon(info.icon);
  if (inline) return inline;
  const rdns = info.rdns.toLowerCase();
  const name = info.name.toLowerCase();
  const match = POPULAR_EVM_WALLETS.find(
    (known) => known.rdnsMatches.includes(rdns) || known.name.toLowerCase() === name,
  );
  return match ? match.iconPath : null;
}

export async function switchToBscTestnet(provider: WalletProvider): Promise<void> {
  try {
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: BSC_TESTNET_HEX }],
    });
  } catch (err) {
    const code = (err as { code?: number })?.code;
    if (code === 4902) {
      await provider.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: BSC_TESTNET_HEX,
            chainName: "BNB Smart Chain Testnet",
            nativeCurrency: { name: "tBNB", symbol: "tBNB", decimals: 18 },
            rpcUrls: [BSC_TESTNET_RPC],
            blockExplorerUrls: [BSC_TESTNET_EXPLORER],
          },
        ],
      });
      return;
    }
    throw err;
  }
}

export function isRequiredChain(chainId: number | null): boolean {
  return chainId === CHAIN_ID;
}
