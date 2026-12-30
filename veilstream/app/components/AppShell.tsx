"use client";

import { useCallback, useState } from "react";
import { CHAIN_ID, PAYROLL_ADDRESS } from "../../lib/contracts";
import { AuditorPanel } from "./AuditorPanel";
import { CreateStreamForm } from "./CreateStreamForm";
import { DiagnosticsDrawer } from "./DiagnosticsDrawer";
import { EmployeePayslip } from "./EmployeePayslip";
import { EmployerSetup } from "./EmployerSetup";
import { EmployerStreams } from "./EmployerStreams";
import { FloatingNav } from "./FloatingNav";
import { HealthStrip } from "./HealthStrip";
import { BriefcaseIcon, EyeIcon, GlobeIcon, LockIcon, ShieldIcon, UserIcon } from "./Icons";
import { ThemeProvider } from "./ThemeContext";
import { WalletProvider, useWallet } from "./WalletContext";

function VeilStreamContent() {
  const { account, isWrongChain, isSwitching, switchChain } = useWallet();
  const [walletOpen, setWalletOpen] = useState(false);
  const [streamsRefreshNonce, setStreamsRefreshNonce] = useState(0);

  const toggleWallet = useCallback(() => setWalletOpen((open) => !open), []);
  const closeWallet = useCallback(() => setWalletOpen(false), []);
  const openWallet = useCallback(() => setWalletOpen(true), []);
  const handleStreamsChanged = useCallback(() => setStreamsRefreshNonce((n) => n + 1), []);

  const ready = Boolean(PAYROLL_ADDRESS) && account !== null && !isWrongChain;

  const statusText = !PAYROLL_ADDRESS
    ? "Contract address is missing. Configure NEXT_PUBLIC_PAYROLL_ADDRESS."
    : !account
      ? "Connect a wallet from the top bar to unlock Employer, Employee, and Auditor workflows."
      : isWrongChain
        ? `Wrong network detected. Switch to BSC Testnet (chain ${CHAIN_ID}) to continue.`
        : "Connected on BSC Testnet. Interactive role flows ship in tasks P2-2 through P2-6.";

  return (
    <>
      <FloatingNav
        walletOpen={walletOpen}
        onToggleWallet={toggleWallet}
        onCloseWallet={closeWallet}
      />

      <main id="top" className="page-shell">
        <section className="hero">
          <span className="eyebrow">
            <span className="eyebrow-icon">
              <ShieldIcon width={13} height={13} />
            </span>
            Confidential payroll on BSC Testnet
          </span>
          <h1 className="hero-title">Salaries streamed privately, every second.</h1>
          <p className="hero-subtitle">
            Employers pay in encrypted cUSDC. Employees decrypt their own payslip and claim
            anytime. Auditors read figures only through expiring, revocable access.
          </p>
          <div className="hero-actions">
            {!account ? (
              <button type="button" className="btn btn--primary" onClick={openWallet}>
                Connect Wallet
              </button>
            ) : isWrongChain ? (
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => void switchChain()}
                disabled={isSwitching}
              >
                {isSwitching ? "Switching…" : "Switch to BSC Testnet"}
              </button>
            ) : (
              <a href="#workspace" className="btn btn--primary">
                Open workspace
              </a>
            )}
            <a href="#privacy" className="btn">
              What stays private
            </a>
          </div>
        </section>

        <HealthStrip />

        {isWrongChain && (
          <section className="glass-card glass-card--danger" role="alert">
            <div className="row-between">
              <div>
                <h2 className="section-title">Wrong network blocked</h2>
                <p className="section-desc">
                  Actions are locked until your wallet switches to BNB Smart Chain Testnet (chain{" "}
                  <span className="mono">{CHAIN_ID}</span>).
                </p>
              </div>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => void switchChain()}
                disabled={isSwitching}
              >
                {isSwitching ? "Switching…" : "Switch to BSC Testnet"}
              </button>
            </div>
          </section>
        )}

        <section id="workspace" aria-labelledby="workspace-heading">
          <div className="section-header">
            <div>
              <h2 id="workspace-heading" className="section-title">
                Workspace
              </h2>
              <p className="section-desc">{statusText}</p>
            </div>
            <span className={`pill ${ready ? "pill--green" : isWrongChain ? "pill--danger" : ""}`}>
              <span
                className={`dot ${ready ? "dot--green" : isWrongChain ? "dot--danger" : "dot--muted"}`}
              />
              {ready ? "Ready on chain 97" : isWrongChain ? "Blocked" : "Locked"}
            </span>
          </div>
        </section>

        <section id="auditor" aria-labelledby="auditor-heading">
          <div className="section-header">
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="glass-icon-tile glass-icon-tile--sm glass-icon-tile--brass">
                <EyeIcon width={17} height={17} />
              </span>
              <div>
                <h2 id="auditor-heading" className="section-title">
                  Auditor
                </h2>
                <p className="section-desc">
                  Grant expiring, revocable read-only decryption access or inspect delegated
                  streams.
                </p>
              </div>
            </div>
          </div>
          <AuditorPanel />
        </section>

        <section id="employee" aria-labelledby="employee-heading">
          <div className="section-header">
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="glass-icon-tile glass-icon-tile--sm glass-icon-tile--slate">
                <UserIcon width={17} height={17} />
              </span>
              <div>
                <h2 id="employee-heading" className="section-title">
                  Employee
                </h2>
                <p className="section-desc">
                  Reveal your encrypted payslip, watch your live estimate tick, and claim accrued
                  pay anytime.
                </p>
              </div>
            </div>
          </div>
          <EmployeePayslip
            refreshNonce={streamsRefreshNonce}
            onChanged={handleStreamsChanged}
          />
        </section>

        <section id="employer" aria-labelledby="employer-heading">
          <div className="section-header">
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="glass-icon-tile glass-icon-tile--sm">
                <BriefcaseIcon width={17} height={17} />
              </span>
              <div>
                <h2 id="employer-heading" className="section-title">
                  Employer
                </h2>
                <p className="section-desc">
                  Fund encrypted cUSDC, authorize the payroll contract, create encrypted per-second
                  streams, and pause or resume them anytime.
                </p>
              </div>
            </div>
          </div>
          <div style={{ display: "grid", gap: "16px" }}>
            <EmployerSetup />
            <CreateStreamForm onCreated={handleStreamsChanged} />
            <EmployerStreams
              refreshNonce={streamsRefreshNonce}
              onChanged={handleStreamsChanged}
            />
          </div>
        </section>

        <section id="privacy" aria-labelledby="privacy-heading">
          <div className="section-header">
            <div>
              <h2 id="privacy-heading" className="section-title">
                What stays private
              </h2>
              <p className="section-desc">
                VeilStream encrypts salary figures on chain and stays honest about what remains
                public.
              </p>
            </div>
          </div>

          <div className="privacy-grid">
            <article className="glass-card">
              <div className="privacy-card-head">
                <span className="glass-icon-tile glass-icon-tile--sm">
                  <LockIcon width={16} height={16} />
                </span>
                <h3>Encrypted on chain</h3>
              </div>
              <ul className="privacy-list">
                <li>
                  <span className="dot dot--green" style={{ marginTop: "7px" }} />
                  Salary rate per second
                </li>
                <li>
                  <span className="dot dot--green" style={{ marginTop: "7px" }} />
                  Banked unpaid balance
                </li>
                <li>
                  <span className="dot dot--green" style={{ marginTop: "7px" }} />
                  Total claimed amount
                </li>
                <li>
                  <span className="dot dot--green" style={{ marginTop: "7px" }} />
                  cUSDC balances and transfer amounts
                </li>
              </ul>
            </article>

            <article className="glass-card">
              <div className="privacy-card-head">
                <span className="glass-icon-tile glass-icon-tile--sm glass-icon-tile--slate">
                  <GlobeIcon width={16} height={16} />
                </span>
                <h3>Public on chain</h3>
              </div>
              <ul className="privacy-list">
                <li>
                  <span className="dot dot--muted" style={{ marginTop: "7px" }} />
                  Employer and employee wallet addresses
                </li>
                <li>
                  <span className="dot dot--muted" style={{ marginTop: "7px" }} />
                  Stream existence, timestamps, and pause state
                </li>
                <li>
                  <span className="dot dot--muted" style={{ marginTop: "7px" }} />
                  The fact that a claim occurred
                </li>
                <li>
                  <span className="dot dot--muted" style={{ marginTop: "7px" }} />
                  Amount wrapped from public USDC into cUSDC
                </li>
              </ul>
            </article>
          </div>
        </section>

        <section className="glass-card" aria-label="Scroll behavior tip">
          <div className="row-between">
            <div>
              <h2 className="section-title" style={{ fontSize: "1.05rem" }}>
                Built for calm, readable finance
              </h2>
              <p className="section-desc">
                Scroll down to watch the top glass bar collapse into the right-hand glass bubble.
                Click the bubble to jump back to the top and expand it.
              </p>
            </div>
            <span className="pill pill--green">Chain 97 · Zama FHEVM</span>
          </div>
        </section>

        <footer className="footer">
          VeilStream · Testnet deployment on BNB Smart Chain (chain 97) · Wrap a lump sum covering
          multiple streams to reduce public wrap-amount leakage.
        </footer>
      </main>

      <DiagnosticsDrawer />
    </>
  );
}

export function AppShell() {
  return (
    <ThemeProvider>
      <WalletProvider>
        <VeilStreamContent />
      </WalletProvider>
    </ThemeProvider>
  );
}
