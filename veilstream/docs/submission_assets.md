# VeilStream — Submission Assets (`P3-3`)

## Links to Include
- **Live app:** https://veilstream.vercel.app/
- **Verified contract (BSC Testnet, chain 97):** https://testnet.bscscan.com/address/0x4AeEA9cbAE5E66494782B3aAa6dAa25f87Ed908F#code
- **Example proof txs:**
  - Create stream (browser Web Worker): https://testnet.bscscan.com/tx/0x591b94260b1e3ca9201ffc7af92ba29eb5ccb891c48d6d2de07f92d9ee5cb18f
  - UI create stream (#2): https://testnet.bscscan.com/tx/0x4d4645890f3d5ef72855efb172729eb631919c5617e2f0e76d38a67ff6be69df
  - Claim proof (`230230` = `385 × 598s`): https://testnet.bscscan.com/tx/0x32fe9c08aba681bc13a90d90f607293000d85bf5388d3cc72470bbc39953a978
  - Pause proof: https://testnet.bscscan.com/tx/0xdbd99d6890505895b4f5f88c3af56f2a7a45ca13acce99a88754bdda6fea3178

---

## Recording Prep Checklist
- Hide bookmarks bar, notifications, `.env`, and any wallet seed/key screens.
- Have **3 wallets** ready on **BSC Testnet (chain 97)** using RPC `https://bsc-testnet.bnbchain.org`:
  1. **Employer** (funded with `tBNB`, `USDCMock`, wrapped `cUSDCMock`, `setOperator` granted)
  2. **Employee** (paid by stream `#2` or a fresh active stream)
  3. **Auditor / Third wallet** (neither employer nor employee)
- Open https://veilstream.vercel.app/ in a clean 1080p browser tab.
- Have the verified BscScan `#code` page open in a second tab.

---

## 3-Minute Video Script

### `0:00 – 0:20` · Hook & Problem
- **Screen:** Hero section on `https://veilstream.vercel.app/` (briefly toggle dark/light mode once, then settle on your favorite theme). Scroll slightly to show the floating glass bar collapse into the top-right bubble, then click it to return to top.
- **Voiceover:** "On a normal blockchain, paying someone on chain puts their entire salary on a public scoreboard. VeilStream is confidential per-second payroll streaming on BNB Smart Chain Testnet, built with Zama FHEVM."

### `0:20 – 0:45` · Honest Privacy Model & Health Strip
- **Screen:** Scroll down to **What stays private** and the **Health strip** (`Verified (4,205 B)`, `cUSDCMock`, chain `97`).
- **Voiceover:** "We're honest about what's private and what's public. Salary rates, banked pay, total claimed, and cUSDC balances and transfers stay encrypted on chain. Wallet addresses, stream timestamps, pause state, and wrapped USDC totals stay public — so employers wrap a lump sum covering multiple employees."

### `0:45 – 1:25` · Employer Setup & Encrypted Stream Creation
- **Screen:** Click top **Connect Wallet** button → expand EIP-6963 popover → connect **Employer**. Show the 4-step **Employer setup checklist** already green (`Mint`, `Approve`, `Wrap`, `Authorize`). Enter **Employee** address and `1000` USDC/month in **Create encrypted stream** (pause briefly on the rounding preview: `385 units/sec`, `997.92 USDC/month`). Click **Create stream** and show the stage track (`preparing keys` → `encrypting` → `simulating` → `waiting for wallet` → `confirming`). Point out the new stream row showing `Encrypted`.
- **Voiceover:** "Setup takes four guided steps. When creating a stream, VeilStream converts monthly pay to whole base units per second and shows the exact rounded amount before encrypting. Encryption runs inside a browser Web Worker so the UI stays smooth, we simulate with `staticCall` first, and creating a stream never touches the token."

### `1:25 – 2:00` · Employee Payslip, Claim & Third-Wallet Block
- **Screen:** Switch wallet to **Employee** → scroll to **My payslips** (starts locked: `Encrypted`). Click **Reveal payslip** → sign the free permit → show monthly rate, banked, total claimed, and the ticking **`estimate`**. Click **Claim** → confirm tx link → re-reveal updated `Total claimed`. Switch to the **Third wallet** → show empty **My payslips**, type the stream ID in **Privacy access check**, click **Attempt reveal**, and show **Access denied**.
- **Voiceover:** "Payslips stay encrypted until the employee signs a free permit to decrypt them in one batch. From there, a live estimate ticks every second, and claiming works on both active and paused streams. When an employer pauses a stream, earned pay stays claimable and paused time adds zero. If a third wallet tries to decrypt that handle directly, the ACL rejects it."

### `2:00 – 2:35` · Expiring, Revocable Auditor Delegation
- **Screen:** Switch back to **Employer** → **Auditor** → **Delegate read-only access** → enter **Auditor** address, `2 hours`, show the scope note, click **Grant access** (status becomes `Active`). Switch to **Auditor** → load delegator streams → click **Reveal (delegated)** (figures appear!). Switch back to **Employer** → **Revoke access**. Back on **Auditor** → clear cached values → **Reveal (delegated)** → denied.
- **Voiceover:** "For compliance, VeilStream uses Zama's expiring, revocable decryption delegations instead of permanent permissions. An auditor can read authorized figures until expiry — never move funds — and loses access immediately once revoked."

### `2:35 – 2:55` · Verified Contract & Diagnostics Drawer
- **Screen:** Click bottom-right **Diagnostics** pill → click **Test forced revert** → show raw `CALL_EXCEPTION` (`0x0ae9c7ed`, `NotEmployee()`). Briefly switch to the **BscScan verified contract** tab (`#code` green checkmark).
- **Voiceover:** "Every write runs through `staticCall` and buffered gas estimation, and our Diagnostics drawer captures raw `CALL_EXCEPTION` details with one-click copy. The contract source is verified on BscScan Testnet, with zero backend and zero database."

### `2:55 – 3:00` · Close
- **Screen:** Back on `https://veilstream.vercel.app/` hero.
- **Voiceover:** "VeilStream is live today on BSC Testnet. Try it at veilstream.vercel.app."

---

## X Thread (7 Posts)

**Post 1/7**
Onchain payroll shouldn't publish every employee's salary to the internet.

Meet **VeilStream**: confidential per-second payroll streaming on @BNBCHAIN Testnet (chain 97), powered by @zama FHEVM.

Live app: https://veilstream.vercel.app/
Built for the BNB Privacy Hackathon (Confidential Onchain Finance).

**Post 2/7**
We don't promise fake anonymity. Here's exactly what VeilStream encrypts vs leaves public:

Encrypted on chain:
- Salary rate / sec
- Banked unpaid balance
- Total claimed
- cUSDC balances & transfers

Public on chain:
- Wallet addresses
- Stream timing & pause state
- Claim events
- Public USDC wrap amount (wrap lump sums!)

**Post 3/7**
How creating a stream works:
- Enter monthly salary (30-day month) -> floored to whole base units/sec
- UI previews the real rounded monthly figure first
- Encrypted in a browser Web Worker (`@zama-fhe/sdk` 3.10.0) so the UI never freezes
- `staticCall` + buffered gas check before sending
- `createStream` never touches the token

**Post 4/7**
How claiming works (and why it never locks pay):
- Employee signs 1 free permit to reveal rate, banked, and total claimed
- Live `estimate` ticks every second while active (365-day cap)
- `claim` passes `allowTransient` to `cUSDCMock`
- Adds the *returned* transfer amount to `totalClaimed`, banks any shortfall
- Works on paused streams too — paused time adds 0

**Post 5/7**
Compliance without handing over keys:
No permanent `FHE.allow` backdoors for auditors.
Employers or employees grant expiring, revocable read-only decryption access via Zama delegations (`delegateDecryption` / `revokeDelegation`).
Auditors read figures with `delegatedDecryptValues` — can never move funds, and lose access on revoke.

**Post 6/7**
Shipped simply — zero Hardhat, zero Foundry, zero backend, zero DB:
- Solidity `0.8.24` + `@fhevm/solidity 0.14.9` (`ZamaBscConfig`), compiled with `solc-js`
- Verified on BscScan Testnet: https://testnet.bscscan.com/address/0x4AeEA9cbAE5E66494782B3aAa6dAa25f87Ed908F#code
- Next.js 16 (Turbopack), strict TS, `node:test` unit tests, EIP-6963 multi-wallet connect + Diagnostics drawer

**Post 7/7**
Proof txs on BSC Testnet:
- Browser Web Worker `createStream`: https://testnet.bscscan.com/tx/0x591b94260b1e3ca9201ffc7af92ba29eb5ccb891c48d6d2de07f92d9ee5cb18f
- Pause test (`delta=0` while paused): https://testnet.bscscan.com/tx/0x5fe5f5b3e5d41d2915dcd5f32174952ac65a94476de852600f984da21a178661
- Live claim proof: https://testnet.bscscan.com/tx/0x32fe9c08aba681bc13a90d90f607293000d85bf5388d3cc72470bbc39953a978

Try the live app (testnet only): https://veilstream.vercel.app/
Feedback welcome!

---

## HackQuest Submission Copy (`P3-4`)
- **Project Name:** VeilStream
- **Tagline:** Confidential per-second payroll streaming on BSC Testnet with Zama FHEVM.
- **Short Description:** VeilStream lets employers stream salaries every second in encrypted `cUSDCMock` without exposing pay rates, banked balances, or claimed totals on chain. Employees sign one free permit to reveal their payslip, watch a live estimate, and claim anytime (even when paused). Auditors receive expiring, revocable read-only decryption access via Zama delegations without permission to move funds. Zero backend, zero database — verified on BSC Testnet and live on Vercel.
- **Live URL:** https://veilstream.vercel.app/
- **Contract Address (BSC Testnet, chain 97):** `0x4AeEA9cbAE5E66494782B3aAa6dAa25f87Ed908F`
- **Track:** Zama — Confidential Onchain Finance (BNB Privacy Hackathon)
