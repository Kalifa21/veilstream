# Setup

## Install
- Node.js 22 LTS or newer, Git, VS Code.
- AI agent (free): Google Antigravity (antigravity.google/download): the VS Code extension, or the CLI.
  Windows CLI in PowerShell: irm https://antigravity.google/cli/install.ps1 | iex    then run: agy
  Free plan has a weekly quota. VERIFY current limits and data-use settings.
  Note: Gemini CLI and Gemini Code Assist no longer serve free personal accounts (since 18 Jun 2026).

## Commands
npm install
npm run compile
npm run typecheck
npm run deploy      (needs go)
npm run spike       (needs go)
npm run fund        (needs go)
npm run claim       (needs go)

## .env (copy .env.example to .env)
BSC_TESTNET_RPC_URL          public BSC testnet RPC
DEPLOYER_PRIVATE_KEY         NEW test-only wallet, 0x-prefixed
NEXT_PUBLIC_PAYROLL_ADDRESS  filled after deploy
BSCSCAN_API_KEY              for verification
Anything starting NEXT_PUBLIC_ is visible to everyone. Never put a key there.
Gas: get tBNB from the official BNB Chain testnet faucet.

## First push to GitHub (create an empty repo on github.com first)
git init
git add .
git status          (check .env is NOT listed)
git commit -m "P0-1: context pack and setup"
git branch -M main
git remote add origin https://github.com/YOUR_NAME/veilstream.git
git push -u origin main

## Every later task
git add .
git status
git commit -m "P0-2: compile reference contract"
git push
