# VeilStream

Confidential per-second payroll streaming on **BNB Smart Chain Testnet** (chain ID `97`) built with **Zama FHEVM**.

- **Live App:** https://veilstream.vercel.app/
- **Verified Contract:** https://testnet.bscscan.com/address/0x4AeEA9cbAE5E66494782B3aAa6dAa25f87Ed908F#code
- **Track:** BNB Privacy Hackathon — Zama "Confidential Onchain Finance" (deadline 15 Jan 2027, 23:59 UTC)

Employers fund encrypted `cUSDCMock` and stream salaries per second. Salary rates, banked unpaid balances, total claimed amounts, and confidential token balances/transfers remain encrypted on chain. Employees decrypt their own payslip privately and claim anytime. Auditors receive temporary, revocable read-only decryption access without ever holding permission to move funds.

---

## What Stays Private

| Encrypted on chain (private) | Public on chain |
|---|---|
| Per-second salary rate | Employer and employee wallet addresses |
| Banked unpaid balance | Stream existence, ID, timestamps, and pause state |
| Total claimed amount | The fact that a claim transaction happened |
| `cUSDCMock` balances and transfer amounts | Amount wrapped from public `USDCMock` into `cUSDCMock` |

> **Tip:** Wrapping from public `USDCMock` into `cUSDCMock` exposes the wrapped total on chain. Wrap a lump sum covering multiple employees instead of matching a single salary.

---

## Deployed Addresses (BSC Testnet — Chain ID `97`)

| Item | Address |
|---|---|
| `ConfidentialPayroll` (verified source) | `0x4AeEA9cbAE5E66494782B3aAa6dAa25f87Ed908F` |
| `cUSDCMock` (6 decimals, ERC-7984 proxy) | `0xbD875FBC6048461f703691793049Da082CeF9e78` |
| `cUSDCMock` implementation | `0xc2200ccdB8900A7678F0223528536332c2496795` |
| `USDCMock` (underlying ERC-20, 6 decimals) | `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC` |
| Zama confidential registry | `0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43` |

> **Do not use** `0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639` — that is `cUSDCMock` on Sepolia, not BSC Testnet.

---

## How It Works (6 Flows)

1. **Employer setup:** Mint mock `USDCMock`, approve `cUSDCMock`, wrap into encrypted `cUSDCMock`, and call `setOperator(payroll, expiry)`.
2. **Create stream:** Enter an employee address and monthly salary (30-day month). The app floors to whole base units per second, previews the real rounded monthly figure, encrypts the rate in a browser Web Worker (`@zama-fhe/sdk`), runs `staticCall`, and broadcasts `createStream`. Creating a stream never calls the token.
3. **Employee payslip:** Values start locked (`Encrypted`). The employee signs a single free permit to decrypt rate, banked pay, and total claimed, and sees a live ticking **`estimate`**.
4. **Claim:** Employee calls `claim(streamId)` (works on active and paused streams). `ConfidentialPayroll` passes `allowTransient` to `cUSDCMock`, adds the *returned* transferred amount to `totalClaimed`, and banks any unpaid shortfall.
5. **Pause / resume:** Employer calls `setStreamActive(streamId, bool)`. Pausing stops new accrual without locking earned pay.
6. **Auditor delegation:** Employer or employee grants expiring read-only decryption access via Zama's `delegateDecryption` and can revoke anytime via `revokeDelegation`. Auditors read via `delegatedDecryptValues` and cannot move funds.

---

## Stack

- **Contract:** Solidity `0.8.24`, `@fhevm/solidity 0.14.9` (`ZamaBscConfig`), compiled with `solc-js` (`evmVersion: "cancun"`), deployed with `ethers 6.18.0`. No Hardhat or Foundry.
- **Frontend:** Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript (strict), `ethers 6.18.0`, `@zama-fhe/sdk 3.10.0`.
- **Storage / Backend:** None. All state is read directly from BSC Testnet.
- **UI:** Liquid glassmorphism with dark (Obsidian) and light (Stone-Mist) mode toggle, collapsible top-right glass scroll bubble, single **Connect Wallet** popover (EIP-6963 + legacy fallbacks + local wallet SVGs), live health strip, and a closed-by-default Diagnostics drawer.

---

## Local Setup

### Prerequisites
- **Node.js `>= 22`** (tested on `v24.12.0`)
- A browser wallet (e.g. MetaMask, Rabby, Zerion, OKX, Coinbase, Trust, Phantom) configured for **BSC Testnet (chain ID `97`)** with test tBNB for gas

### 1. Install & Configure
```bash
git clone <your-repo-url>
cd veilstream
npm install
cp .env.example .env
```

Edit `.env`:
```env
BSC_TESTNET_RPC_URL=https://bsc-testnet.bnbchain.org
NEXT_PUBLIC_PAYROLL_ADDRESS=0x4AeEA9cbAE5E66494782B3aAa6dAa25f87Ed908F
DEPLOYER_PRIVATE_KEY=          # only needed for CLI scripts; use a new test-only wallet
BSCSCAN_API_KEY=               # optional: only needed for API contract verification
```

> Anything prefixed `NEXT_PUBLIC_` is bundled into the browser. **Never** put private keys in `NEXT_PUBLIC_*` variables or commit `.env`.

### 2. Run the Web App
```bash
npm run dev       # http://localhost:3000
npm run build     # production build
npm run start     # serve production build
```

### 3. Checks & Tests
```bash
npm run compile         # compiles contracts/ConfidentialPayroll.sol -> artifacts/ConfidentialPayroll.json
npm run typecheck       # strict tsc --noEmit
npm test                # node:test unit tests for lib/money.ts (11/11)
npm run check:negative  # read-only eth_call tests asserting NotEmployee, NotEmployer, ZeroAddress
```

### 4. Live Testnet Scripts (spend test tBNB / move test tokens)
```bash
npm run deploy          # deploys ConfidentialPayroll to chain 97
npm run spike           # Node: encrypt 385 -> createStream -> decrypt rate
npm run fund            # mint 1000 USDC -> approve -> wrap -> setOperator (30d)
npm run claim           # claim stream 0 and decrypt total claimed
npm run check:pause     # pause stream 0, verify claim while paused, verify 0 accrual during pause
npm run verify          # generates artifacts/standard-input.json (and submits if BSCSCAN_API_KEY is set)
```

---

## Live Testnet Verification Proofs

| Check | Result / Tx Hash |
|---|---|
| `P0-4` Node encrypt + `createStream` + decrypt | [`0xac41…4583`](https://testnet.bscscan.com/tx/0xac41b4ea17738d3c4056ea0a61785d02ac90b5afb593775a13d0d3e9bbb94583) — decrypted rate `385n` |
| `P0-5` Fund & claim | [`0x32fe…a978`](https://testnet.bscscan.com/tx/0x32fe9c08aba681bc13a90d90f607293000d85bf5388d3cc72470bbc39953a978) — total claimed `230230n` (`385 × 598s`) |
| `P0-6` Browser Web Worker `createStream` | [`0x591b…b18f`](https://testnet.bscscan.com/tx/0x591b94260b1e3ca9201ffc7af92ba29eb5ccb891c48d6d2de07f92d9ee5cb18f) — stream `#1`, smooth UI |
| `P1-2` Negative revert checks | 5/5 custom errors matched (`NotEmployee`, `NotEmployer`, `ZeroAddress`) |
| `P1-3` Pause test | Pause [`0xdbd9…3178`](https://testnet.bscscan.com/tx/0xdbd99d6890505895b4f5f88c3af56f2a7a45ca13acce99a88754bdda6fea3178), Claim #1 [`0xc781…8ee1`](https://testnet.bscscan.com/tx/0xc7816951f17a8f6cc290621bd244ab1eb9de08615d375d8412e1842a4a868ee1) (`delta=3474625`), Claim #2 [`0x5fe5…8661`](https://testnet.bscscan.com/tx/0x5fe5f5b3e5d41d2915dcd5f32174952ac65a94476de852600f984da21a178661) (`delta=0`) |
| `P1-4` Contract verification | Verified source visible on [BscScan Testnet](https://testnet.bscscan.com/address/0x4AeEA9cbAE5E66494782B3aAa6dAa25f87Ed908F#code) |
| `P2-3` UI `createStream` | [`0x4d46…69df`](https://testnet.bscscan.com/tx/0x4d4645890f3d5ef72855efb172729eb631919c5617e2f0e76d38a67ff6be69df) — stream `#2` |
| `P2-4`–`P2-7` Payslip, claim, pause/resume, auditor delegation, diagnostics | Confirmed live in Chrome; public deployment verified at https://veilstream.vercel.app/ |

---

## Limitations & Known Notes

- **Testnet only:** Built for BSC Testnet (`97`) with a single token (`cUSDCMock`, 6 decimals).
- **Rate & accrual caps:** `MAX_RATE = 1_000_000_000` base units/sec; `MAX_ELAPSED = 365 days`. Time beyond 365 days without a claim or pause is not paid.
- **Rounding down:** Monthly salary converts using `monthlyUnits / 2_592_000n` (30-day month) and rounds down. The UI previews the actual monthly total before encrypting.
- **Shortfall handling:** If the employer's `cUSDCMock` balance is below the amount due, `claim` transfers `0` without reverting and keeps the unpaid balance in `banked`.
- **No in-place rate editing:** Pause the existing stream and create a new one.
- **Auditor delegation scope:** An employer's delegation covers **every stream** they created in this payroll contract until expiry or revocation.
- **Wallet RPC troubleshooting:** Some wallets default BSC Testnet to `https://api.zan.top`, which blocks unauthenticated `eth_call` and `eth_sendRawTransaction`. Set your wallet's BSC Testnet RPC URL to `https://bsc-testnet.bnbchain.org` (backup: `https://data-seed-prebsc-1-s1.bnbchain.org:8545`).
- **Node 24 on Windows (`undici` timeout):** If Node scripts hit `UND_ERR_CONNECT_TIMEOUT` against `https://relayer.testnet.zama.org`, set:
  ```powershell
  $env:NODE_OPTIONS='--dns-result-order=ipv4first --no-network-family-autoselection'
  ```
- **Browser Web Worker threading:** `encrypt.worker.js` logs a non-fatal notice asking for `COOP`/`COEP` headers to enable multi-threaded WASM. Single-threaded worker encryption runs cleanly without blocking the UI.
- **Out of scope:** Mainnet, multi-token payroll, batch creation, backend/database, login, hidden addresses, and notifications.
