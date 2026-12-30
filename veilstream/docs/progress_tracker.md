# Progress tracker

Status: [ ] todo, [~] doing, [x] done (with proof: command output or tx hash)

## Phase 0: prove encryption (29 Dec - 1 Jan). Nothing else starts until P0-5 passes.
- [x] P0-1 Setup. Accept: `npm install` succeeds; `node -v` is 22 or newer. (Proof: `node -v` -> `v24.12.0`; `npm install` exited 0, added 52 packages.)
- [x] P0-2 Compile. Copy reference files into contracts/, scripts/, lib/. Accept: `npm run compile` and `npm run typecheck` pass. (Proof: `Compiled. Bytecode bytes: 4999`, exit 0; `tsc --noEmit` exit 0.)
- [x] P0-3 Deploy (needs go). Accept: address in .env; code visible on testnet.bscscan.com. (Proof: `0x4AeEA9cbAE5E66494782B3aAa6dAa25f87Ed908F`; `getCode` = 4205 bytes on chain 97; user confirmed saved in `.env` and bytecode visible on testnet.bscscan.com.)
- [x] P0-4 Node encryption spike (needs go). Accept: spike prints a tx hash and "decrypted rate: 385". (Proof: tx `0xac41b4ea17738d3c4056ea0a61785d02ac90b5afb593775a13d0d3e9bbb94583`; printed `decrypted rate: 385n (expected 385)` using `NODE_OPTIONS='--dns-result-order=ipv4first --no-network-family-autoselection'`; process stayed open after `sdk.terminate()` and was stopped.)
- [x] P0-5 Fund and claim (needs go). Accept: claim.ts prints a total above 0. (Proof: `total claimed (base units): 230230n` = `385 * 598s`; claim tx `0x32fe9c08aba681bc13a90d90f607293000d85bf5388d3cc72470bbc39953a978`; exit 0.)
- [x] P0-6 Browser spike: one bare Next.js page, connect, encrypt, createStream. Accept: tx succeeds in Chrome with MetaMask or Rabby; UI does not freeze. (Proof: tx `0x591b94260b1e3ca9201ffc7af92ba29eb5ccb891c48d6d2de07f92d9ee5cb18f`, status 1, block 151360709, gasUsed 586767, streamCount=2; user confirmed UI heartbeat smooth; `encrypt.worker.js:86` warned about missing COOP/COEP for multi-threaded WASM, ran single-threaded in worker cleanly.)

## Phase 1: contract and logic (2 - 5 Jan)
- [x] P1-1 lib/money.ts with node:test tests. Accept: tests pass. (Proof: `npm test` 11/11 pass; `npm run typecheck` exit 0; `npm run compile` exit 0.)
- [x] P1-2 Negative checks script. Accept: non-employee claim, non-employer pause and zero-address constructor all revert. (Proof: `npm run check:negative` exit 0 — 5/5 custom errors matched: `NotEmployee`, `NotEmployer`, `NotEmployee` on stream 1, `NotEmployer` on stream 1, `ZeroAddress`; `npm run typecheck` exit 0.)
- [x] P1-3 Pause test on testnet. Accept: earned amount claimable while paused; no pay added for paused time. (Proof: pause tx `0xdbd99d6890505895b4f5f88c3af56f2a7a45ca13acce99a88754bdda6fea3178`, `bankedAtPause=3474625` = `385 * 9025s`; claim #1 after 32s paused paid `3474625` (`banked=0`); claim #2 after 35s paused paid `0` (`banked=0`); exit 0.)
- [x] P1-4 Verify contract on BscScan. Accept: verified source visible. (Proof: `scripts/verify.mjs` generated `artifacts/standard-input.json` with exact 4999-byte match; user uploaded via Standard-Json-Input and confirmed green checkmark on `testnet.bscscan.com/address/0x4AeEA9cbAE5E66494782B3aAa6dAa25f87Ed908F#code`.)

## Phase 2: frontend (6 - 10 Jan)
- [x] P2-1 Wallet connect (EIP-6963) + health strip. Accept: two wallets listed; wrong chain blocked. (Proof: `typecheck` exit 0, `test` 11/11; user confirmed UI, wallets, wrong-chain block, health strip, light/dark liquid-glass theme, collapsing top-right bubble, and local wallet icons.)
- [x] P2-2 Employer setup (approve, wrap, setOperator). Accept: a new wallet completes it in the UI. (Proof: `typecheck` exit 0, `test` 11/11; user confirmed all 4 steps — Mint, Approve, Wrap, Authorize — confirmed in Chrome UI.)
- [x] P2-3 Create stream with progress states. Accept: stream appears in the list. (Proof: tx `0x4d4645890f3d5ef72855efb172729eb631919c5617e2f0e76d38a67ff6be69df`, status 1, block 151376490, gasUsed 586731, stream #2 created, `streamCount=3`; `typecheck` exit 0, `test` 11/11.)
- [x] P2-4 Payslip decrypt + estimate. Accept: employee sees it; a third wallet cannot. (Proof: `typecheck` exit 0, `test` 11/11; user confirmed employee revealed rate/banked/total claimed + live estimate, and third wallet received `Access denied` in Privacy access check.)
- [x] P2-5 Claim, pause, resume. Accept: all three from the UI. (Proof: `typecheck` exit 0, `test` 11/11; user confirmed pause, resume, and claim all worked in Chrome UI.)
- [x] P2-6 Auditor delegate, view, revoke. Accept: auditor reads, then cannot after revoke (clear cached values). (Proof: `typecheck` exit 0, `test` 11/11; user confirmed grant, delegated reveal, revoke, and post-revoke denial live in Chrome UI.)
- [x] P2-7 Diagnostics drawer. Accept: a forced revert shows raw details. (Proof: `typecheck` exit 0, `test` 11/11; user clicked Test forced revert + Copy and pasted raw `CALL_EXCEPTION` with `data: "0x0ae9c7ed"` / `NotEmployee()` selector.)

## Phase 3: ship (11 - 14 Jan)
- [x] P3-1 Deploy to Vercel (needs go). Accept: full flow on the public URL in a fresh browser. (Proof: live at `https://veilstream.vercel.app/`; local gate passed; user confirmed full flow works in fresh browser.)
- [x] P3-2 README: setup, privacy table, addresses, limitations. Accept: a stranger can run it. (Created `README.md` with live Vercel URL, privacy table, verified addresses, commands, proof tx hashes, limitations, and troubleshooting.)
- [x] P3-3 3-minute video, X thread. (Proof: script/thread/copy in `docs/submission_assets.md`; user confirmed video done and X thread posted.)
- [x] P3-4 Submit on HackQuest by 14 Jan. (Proof: user confirmed submitted on HackQuest on 30 Dec 2026 — ahead of 14 Jan target and 15 Jan 23:59 UTC deadline.)

## Decisions
- D1 Per-second streaming.
- D2 Auditor access by expiring delegation, not FHE.allow.
- D3 solc-js + ethers, no Hardhat/Foundry.
- D4 Claims work on paused streams.

## Open questions (VERIFY)
- Q1 USDCMock mint(address,uint256) signature and limit. (Partially verified in P0-5: `mint(address,uint256)` exists and minted `1000` USDC with 6 decimals; upper mint cap not probed.)
- Q2 cUSDCMock behaves like the OpenZeppelin ERC7984 wrapper (wrap, setOperator, confidentialTransferFrom). (Verified in P0-5: EIP-1967 proxy -> impl `0xc2200ccdB8900A7678F0223528536332c2496795`; `underlying()`, `wrap`, `setOperator`, and `confidentialTransferFrom` all succeeded live. Shortfall-returns-0 case not yet tested live.)
- Q3 Testnet relayer needs no API key. (Verified in P0-4: `encrypt` and `decryptValues` succeeded against `https://relayer.testnet.zama.org` with no API key.)
- Q4 Stream list: can the public RPC serve event logs? Fallback: loop over streamCount. (Using `streamCount` loop in `lib/streams.ts` — confirmed live in P2-3.)
- Q5 Hackathon rules on AI-written code and eligibility.

## Log
- 2026-12-30 | P3-4 | pass: user confirmed HackQuest submission completed (16 days ahead of 15 Jan 2027 deadline) | pending commit
- 2026-12-30 | P3-3 | pass: drafted `docs/submission_assets.md`; user confirmed X thread posted and video done | pending commit
- 2026-12-30 | P3-2 | pass: wrote `README.md` (live app, privacy table, BSC Testnet addresses, 6 flows, setup/scripts, verified proof txs, limitations, troubleshooting) | pending commit
- 2026-12-30 | P3-1 | pass: deployed live at `https://veilstream.vercel.app/`; user confirmed full flow works in a fresh browser; polished local wallet SVGs (MetaMask, Zerion, added Phantom) | pending commit
- 2026-12-30 | P2-7 | pass: added `lib/diagnostics.ts`, wired `lib/tx.ts`, added `DiagnosticsDrawer.tsx`; `typecheck` exit 0, `test` 11/11; user verified forced revert captured raw `CALL_EXCEPTION` (`0x0ae9c7ed`) and copy button worked | pending commit
- 2026-12-30 | P2-6 | pass: added `AuditorPanel.tsx`; `typecheck` exit 0, `test` 11/11; user confirmed `delegateDecryption`, `delegatedDecryptValues`, `revokeDelegation`, and post-revoke denial live on BSC Testnet | pending commit
- 2026-12-29 | P2-5 | pass: added Pause/Resume in `EmployerStreams.tsx` and Claim in `EmployeePayslip.tsx`; `typecheck` exit 0, `test` 11/11; user confirmed all three worked in Chrome UI | pending commit
- 2026-12-29 | P2-4 | pass: added `lib/decrypt.ts` & `EmployeePayslip.tsx`; `typecheck` exit 0, `test` 11/11; user confirmed employee decrypt + live estimate worked and third wallet got `Access denied` | pending commit
- 2026-12-29 | P2-3 | pass: UI created stream #2 (`0x4d4645890f3d5ef72855efb172729eb631919c5617e2f0e76d38a67ff6be69df`, status 1, block 151376490, gasUsed 586731, `streamCount=3`); `typecheck` exit 0, `test` 11/11; Q4 resolved via `streamCount` loop | pending commit
- 2026-12-29 | P2-2 | pass: added `lib/abis.ts`, `lib/tx.ts`, `app/components/EmployerSetup.tsx`; `typecheck` exit 0, `test` 11/11; user confirmed all 4 steps (Mint, Approve, Wrap, Authorize) confirmed in Chrome UI | pending commit
- 2026-12-29 | P2-1 | pass: full liquid-glass UI (dark obsidian monochrome + stone-mist light mode, theme toggle, collapsing top-right glass bubble, single Connect Wallet popover with EIP-6963 + legacy fallbacks + local wallet SVGs, wrong-chain block, health strip); `typecheck` exit 0, `test` 11/11; user approved | pending commit
- 2026-12-29 | P1-4 | pass: `scripts/verify.mjs` generated `artifacts/standard-input.json` (7 sources, exact 4999-byte match); manual upload on `testnet.bscscan.com/verifyContract` succeeded (user confirmed green checkmark on `#code`) | pending commit
- 2026-12-29 | P1-3 | pass: stream 0 pause (`0xdbd9...3178`, `bankedAtPause=3474625` = 385×9025s) -> claim #1 (`0xc781...8ee1`, +32s paused, `delta1=3474625`, `banked=0`) -> claim #2 (`0x5fe5...8661`, +35s paused, `delta2=0`, `banked=0`); exit 0; stream 0 left paused | pending commit
- 2026-12-29 | P1-2 | pass: created `scripts/negative-checks.ts` & `"check:negative"` script; 5/5 read-only checks reverted with exact custom errors (`NotEmployee`, `NotEmployer`, `ZeroAddress`, incl. stream 1 cross-role checks); `typecheck` exit 0 | pending commit
- 2026-12-29 | P1-1 | pass: created `lib/money.ts` & `lib/money.test.ts`, added `"test"` script; `npm test` 11/11 pass, `npm run typecheck` exit 0, `npm run compile` exit 0 (4999 bytes) | pending commit
- 2026-12-29 | P0-6 | pass: Chrome browser spike created stream 1 (`0x591b94260b1e3ca9201ffc7af92ba29eb5ccb891c48d6d2de07f92d9ee5cb18f`, status 1, block 151360709, gasUsed 586767, streamCount=2); smooth UI heartbeat in `encrypt.worker.js`; noted COOP/COEP warning for WASM threads (single-threaded worker worked) and wallet RPC `api.zan.top` issue (fixed by switching wallet RPC to `https://bsc-testnet.bnbchain.org`) | pending commit
- 2026-12-29 | P0-5 | pass: fund.mjs (mint `0x6646...ed3d`, approve `0xefcd...e2ec`, wrap `0xae72...3459`, setOperator `0x10bf...0964`) + claim.ts (`0x32fe9c08aba681bc13a90d90f607293000d85bf5388d3cc72470bbc39953a978`) exited 0; `total claimed (base units): 230230n` (385 × 598s); Q1 & Q2 live-confirmed (cap/shortfall still untested) | pending commit
- 2026-12-29 | P0-4 | pass: encrypt -> staticCall -> createStream tx `0xac41b4ea17738d3c4056ea0a61785d02ac90b5afb593775a13d0d3e9bbb94583` -> `decrypted rate: 385n (expected 385)`; needed `NODE_OPTIONS='--dns-result-order=ipv4first --no-network-family-autoselection'` on Node 24/Windows to avoid `UND_ERR_CONNECT_TIMEOUT`; Q3 confirmed (no API key needed); note process lingered after `sdk.terminate()` | pending commit
- 2026-12-29 | P0-3 | pass: deployed `0x4AeEA9cbAE5E66494782B3aAa6dAa25f87Ed908F` on chain 97 (4205 runtime bytes, `confidentialToken` = `0xbD875FBC6048461f703691793049Da082CeF9e78`, `streamCount` = 0); user confirmed `.env` updated & bytecode visible on testnet.bscscan.com | pending commit
- 2026-12-29 | P0-2 | pass: copied 8 reference/ files verbatim; `npm run compile` exit 0 (4999 bytecode bytes); `npm run typecheck` exit 0 | pending commit
- 2026-12-29 | P0-1 | pass: `node -v` v24.12.0; `npm install` exit 0 (52 packages added, 53 audited; 2 audit vulnerabilities: 1 low, 1 high — versions unchanged) | pending commit
