# VeilStream: agent entry point (CLAUDE)

Confidential payroll streaming on BNB Smart Chain Testnet (chainId 97) with Zama FHEVM.

Read these in order before doing anything:
1. docs/project_overview.md
2. docs/architecture.md
3. docs/encryption.md  (the previous build failed here; do not improvise)
4. docs/code_standards.md
5. docs/ai_workflow_rules.md
6. docs/ui_context.md
7. docs/progress_tracker.md
8. docs/setup.md

Non-negotiables:
- One task ID at a time. Wait for the user's "go".
- reference/ holds compile-checked and type-checked code. Copy it; do not rewrite it from memory.
- Never open, print or ask for .env values or private keys.
- Mark anything unconfirmed as VERIFY.
