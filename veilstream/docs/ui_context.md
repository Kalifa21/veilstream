# UI context

## Direction
Dark-first. Neobrutalist structure (2px high-contrast borders, hard offset shadows, square-ish corners) with glass cards (translucent fill, backdrop blur). Text must stay readable: blur only behind cards.

## Colours
bg #0A0B0F, card rgba(255,255,255,0.06), border #F4F4F5, text #F4F4F5, muted #A1A1AA,
accent #F0B90B (BNB), private #8B5CF6, success #22C55E, danger #EF4444.

## Fonts
Space Grotesk (headings, body); JetBrains Mono with tabular numbers (handles, hashes, amounts). next/font/google.

## Screens
1. Connect: list of EIP-6963 wallets, window.ethereum fallback, "Switch to BSC Testnet".
2. Health strip (all screens): chain, contract address, code found at address, token, SDK status.
3. Employer: setup checklist (funded, approved), create stream, my streams, pause/resume.
4. Employee: payslip (locked until decrypt), live estimate, claim.
5. Auditor: delegate / revoke, auditor view.
6. Diagnostics drawer (closed by default): raw CALL_EXCEPTION and estimateGas errors, with copy button.

## States for every action
idle, preparing keys, encrypting, simulating, waiting for wallet, confirming, success (explorer link), error (plain sentence + "details").
Also: no wallet, wrong chain, not configured, empty list, user rejected.

## Wording
Plain English. "Your salary is encrypted" not "FHE ciphertext". Hidden values show "Encrypted" with a "Reveal" button.
Never promise anonymity: addresses and timing are public.
