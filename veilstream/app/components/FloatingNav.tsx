"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { shortAddress } from "../../lib/wallet";
import { ConnectPanel } from "./ConnectPanel";
import {
  ArrowUpIcon,
  BriefcaseIcon,
  ChevronDownIcon,
  EyeIcon,
  GridIcon,
  MoonIcon,
  ShieldIcon,
  SunIcon,
  UserIcon,
  WalletIcon,
} from "./Icons";
import { useTheme } from "./ThemeContext";
import { useWallet } from "./WalletContext";

export function FloatingNav({
  walletOpen,
  onToggleWallet,
  onCloseWallet,
}: {
  walletOpen: boolean;
  onToggleWallet: () => void;
  onCloseWallet: () => void;
}) {
  const { account, isWrongChain, refreshWallets } = useWallet();
  const { theme, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);

  // Collapse into the top-right glass bubble whenever scrolled away from the top.
  // Only re-expands when close to the top (<= 80px) or when clicking the bubble.
  useEffect(() => {
    let ticking = false;

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        if (window.scrollY <= 80) {
          setCollapsed(false);
        } else if (!walletOpen) {
          setCollapsed(true);
        }
        ticking = false;
      });
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [walletOpen]);

  // Keep expanded and re-scan lazy wallet injections whenever the wallet popover opens.
  useEffect(() => {
    if (walletOpen) {
      setCollapsed(false);
      refreshWallets();
    }
  }, [walletOpen, refreshWallets]);

  // Close popover on outside click or Escape.
  useEffect(() => {
    if (!walletOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onCloseWallet();
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseWallet();
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [walletOpen, onCloseWallet]);

  const handleBubbleClick = useCallback(() => {
    setCollapsed(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const walletBtnClass = [
    "nav-wallet-btn",
    account && !isWrongChain ? "nav-wallet-btn--connected" : "",
    isWrongChain ? "nav-wallet-btn--wrong" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      {/* Delicate blur-only edge haze fades away when collapsed so the glass bar stays airy */}
      <div className={`nav-scrim ${collapsed ? "nav-scrim--hidden" : ""}`} aria-hidden="true" />

      <div ref={containerRef} className={`nav-anchor ${collapsed ? "nav-anchor--collapsed" : ""}`}>
        <nav className="liquid-nav" aria-label="Primary navigation" aria-hidden={collapsed}>
          <a href="#top" className="nav-brand" title="VeilStream" aria-label="VeilStream home">
            <span className="nav-brand-icon">
              <ShieldIcon width={15} height={15} />
            </span>
            <span className="nav-label">VeilStream</span>
          </a>

          <span className="nav-divider nav-divider--links" aria-hidden="true" />

          <div className="nav-links">
            <a href="#overview" className="nav-link" title="Overview" aria-label="Overview">
              <GridIcon width={15} height={15} />
              <span className="nav-label">Overview</span>
            </a>
            <a href="#employer" className="nav-link" title="Employer" aria-label="Employer">
              <BriefcaseIcon width={15} height={15} />
              <span className="nav-label">Employer</span>
            </a>
            <a href="#employee" className="nav-link" title="Employee" aria-label="Employee">
              <UserIcon width={15} height={15} />
              <span className="nav-label">Employee</span>
            </a>
            <a href="#auditor" className="nav-link" title="Auditor" aria-label="Auditor">
              <EyeIcon width={15} height={15} />
              <span className="nav-label">Auditor</span>
            </a>
          </div>

          <span className="nav-divider" aria-hidden="true" />

          <button
            type="button"
            className="nav-icon-btn"
            onClick={toggleTheme}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? (
              <SunIcon width={16} height={16} />
            ) : (
              <MoonIcon width={16} height={16} />
            )}
          </button>

          <button
            type="button"
            className={walletBtnClass}
            onClick={onToggleWallet}
            aria-expanded={walletOpen}
            aria-haspopup="dialog"
            title={account ? shortAddress(account) : "Connect wallet"}
          >
            {account ? (
              <span className={`dot ${isWrongChain ? "dot--danger" : "dot--green"}`} />
            ) : (
              <WalletIcon width={15} height={15} />
            )}
            <span className={`nav-label ${account ? "mono" : ""}`}>
              {account ? shortAddress(account) : "Connect Wallet"}
            </span>
            <span className={`nav-wallet-chevron ${walletOpen ? "nav-wallet-chevron--open" : ""}`}>
              <ChevronDownIcon width={14} height={14} />
            </span>
          </button>
        </nav>

        {walletOpen && !collapsed && <ConnectPanel onClose={onCloseWallet} />}
      </div>

      {/* Right-aligned liquid-glass bubble appears when scrolling down; clicking returns to top */}
      <button
        type="button"
        className={`nav-bubble ${collapsed ? "nav-bubble--visible" : ""}`}
        onClick={handleBubbleClick}
        aria-label="Back to top and expand menu"
        title="Back to top"
        tabIndex={collapsed ? 0 : -1}
      >
        <span className="nav-bubble-inner">
          <span className="nav-bubble-icon nav-bubble-icon--shield">
            <ShieldIcon width={20} height={20} />
          </span>
          <span className="nav-bubble-icon nav-bubble-icon--arrow">
            <ArrowUpIcon width={20} height={20} />
          </span>
        </span>
      </button>
    </>
  );
}
