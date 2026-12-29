"use client";

import { CHAIN_ID } from "../../lib/contracts";
import { POPULAR_EVM_WALLETS, resolveWalletIcon, shortAddress } from "../../lib/wallet";
import { LogOutIcon } from "./Icons";
import { useWallet } from "./WalletContext";

export function ConnectPanel({ onClose }: { onClose?: () => void }) {
  const {
    wallets,
    selected,
    account,
    chainId,
    isWrongChain,
    isConnecting,
    isSwitching,
    walletError,
    connect,
    disconnect,
    switchChain,
  } = useWallet();

  const installedRdns = new Set(wallets.map((w) => w.info.rdns.toLowerCase()));
  const installedNames = new Set(wallets.map((w) => w.info.name.toLowerCase()));

  const notInstalled = POPULAR_EVM_WALLETS.filter(
    (known) =>
      !known.rdnsMatches.some((r) => installedRdns.has(r)) &&
      !installedNames.has(known.name.toLowerCase()),
  );

  return (
    <div className="wallet-popover" role="dialog" aria-label="Wallet options">
      <div className="popover-header">
        <div>
          <h2 className="popover-title">{account ? "Connected wallet" : "Connect a wallet"}</h2>
          <p className="popover-subtitle">
            {account
              ? `${selected?.info.name ?? "Wallet"} · chain ${chainId ?? "?"}`
              : `${wallets.length} detected in this browser`}
          </p>
        </div>
        <span className={`pill ${isWrongChain ? "pill--danger" : account ? "pill--green" : "pill--slate"}`}>
          <span
            className={`dot ${isWrongChain ? "dot--danger" : account ? "dot--green" : "dot--slate"}`}
          />
          {isWrongChain ? "Wrong chain" : account ? "Active" : "Offline"}
        </span>
      </div>

      {account && (
        <div className="connected-summary">
          <div className="connected-row">
            <span className="muted">Address</span>
            <span className="mono">{shortAddress(account)}</span>
          </div>
          <div className="connected-row">
            <span className="muted">Network</span>
            <span className="mono">
              {isWrongChain
                ? `Chain ${chainId ?? "?"} (need ${CHAIN_ID})`
                : `BSC Testnet (${CHAIN_ID})`}
            </span>
          </div>
          {isWrongChain && (
            <button
              type="button"
              className="btn btn--primary btn--sm btn--full"
              onClick={() => void switchChain()}
              disabled={isSwitching}
            >
              {isSwitching ? "Switching…" : "Switch to BSC Testnet"}
            </button>
          )}
        </div>
      )}

      {wallets.length > 0 && (
        <>
          <div className="popover-section-label">Detected in this browser</div>
          <div className="wallet-list">
            {wallets.map((wallet) => {
              const isActive = selected?.info.uuid === wallet.info.uuid && account !== null;
              const iconSrc = resolveWalletIcon(wallet.info);
              return (
                <button
                  key={wallet.info.uuid}
                  type="button"
                  className={`wallet-option ${isActive ? "wallet-option--active" : ""}`}
                  onClick={async () => {
                    await connect(wallet);
                    onClose?.();
                  }}
                  disabled={isConnecting}
                >
                  <span className="wallet-option-left">
                    {iconSrc ? (
                      <img className="wallet-icon" src={iconSrc} alt="" width={30} height={30} />
                    ) : (
                      <span className="wallet-icon-fallback" aria-hidden="true">
                        {wallet.info.name.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span className="wallet-option-meta">
                      <span className="wallet-option-name">{wallet.info.name}</span>
                      <span className="wallet-option-rdns mono">{wallet.info.rdns}</span>
                    </span>
                  </span>
                  {isActive && <span className="pill pill--green">Active</span>}
                </button>
              );
            })}
          </div>
        </>
      )}

      {notInstalled.length > 0 && (
        <>
          <div className="popover-section-label">Other supported EVM wallets</div>
          <div className="wallet-list">
            {notInstalled.map((wallet) => (
              <a
                key={wallet.id}
                href={wallet.installUrl}
                target="_blank"
                rel="noreferrer"
                className="wallet-option wallet-option--muted"
              >
                <span className="wallet-option-left">
                  <img
                    className="wallet-icon"
                    src={wallet.iconPath}
                    alt={`${wallet.name} icon`}
                    width={34}
                    height={34}
                  />
                  <span className="wallet-option-meta">
                    <span className="wallet-option-name">{wallet.name}</span>
                    <span className="wallet-option-rdns">Not installed · Get extension</span>
                  </span>
                </span>
                <span className="pill">Install</span>
              </a>
            ))}
          </div>
        </>
      )}

      {walletError && (
        <div className="error-box" role="alert">
          <div>{walletError.summary}</div>
          <details>
            <summary style={{ cursor: "pointer", marginTop: "4px", fontSize: "0.75rem" }}>
              Details
            </summary>
            <pre className="error-details mono">{walletError.details}</pre>
          </details>
        </div>
      )}

      {account && (
        <div className="popover-actions">
          <button
            type="button"
            className="btn btn--danger btn--sm btn--full"
            onClick={() => {
              disconnect();
              onClose?.();
            }}
          >
            <LogOutIcon width={14} height={14} />
            Disconnect
          </button>
        </div>
      )}

      <p className="popover-footnote">
        Any EIP-6963 browser wallet (MetaMask, Rabby, Zerion, OKX, Coinbase, Trust) connects
        automatically once installed.
      </p>
    </div>
  );
}
