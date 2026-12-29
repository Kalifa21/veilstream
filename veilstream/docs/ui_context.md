# UI context

## Direction
Full liquid glassmorphism (frosted translucent cards, crisp `1px` specular borders, subtle ambient shadows, rounded corners). No neobrutalist borders, no hard offset shadows, no purple/cyan two-color AI gradients.
Supports both **dark mode** (default: deep neutral obsidian) and **light mode** (warm alabaster paper) via a toggle in the floating top bar, persisted in `localStorage`.

## Colours (editorial private-banking palette)
- **Dark (Obsidian)**: bg `#09090B`, card `rgba(24,24,27,0.62)`, border `rgba(255,255,255,0.09)`, text `#FAFAF9`, muted `#9898A3`, primary emerald-sage `#4DA982`, secondary brass `#C8A96B`, slate `#8CA3B5`, danger `#E06C65`.
- **Light (Warm Alabaster)**: bg `#F8F7F4`, card `rgba(255,255,255,0.76)`, border `rgba(20,20,19,0.08)`, text `#141413`, muted `#626468`, primary spruce `#1F6E54`, secondary brass `#8C6827`, mineral slate `#435C70`, danger `#B54038`.

## Fonts
Space Grotesk (headings, body); JetBrains Mono with tabular numbers (handles, hashes, amounts). `next/font/google`.

## Navigation & Wallet UX
- Floating translucent liquid-glass capsule at the top of the page above a very light edge blur haze (preserves true glass refraction while softening text underneath).
- **Scroll behavior**: collapses and glides into a **clickable top-right liquid-glass orb/bubble** when scrolling down; clicking the bubble scrolls smoothly back to the top and expands the bar (scrolling up also re-expands it).
- **Single Connect Wallet button** in the top capsule; clicking expands a frosted popover listing detected EIP-6963 wallets + legacy fallbacks (`window.ethereum.providers`, `window.okxwallet`, `window.zerionWallet`) + links for popular uninstalled wallets (MetaMask, Rabby, Zerion, OKX, Coinbase, Trust), wrong-chain switch CTA, and disconnect.

## Screens
1. Floating nav + Connect popover: EIP-6963 wallets, theme toggle, "Switch to BSC Testnet".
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
