# Code standards

## Style
- TypeScript strict. No `any`. Small files, named exports (except Next.js pages).
- Amounts are bigint. Never use floating point for money; parse with ethers parseUnits.
- Solidity: custom errors, events on state changes, comments only where the reason is not obvious.

## Validation
- Addresses: isAddress then getAddress. Reject the zero address.
- Salary: positive, max 6 decimals, rate above 0 and within MAX_RATE.
- chainId 97 checked before every encrypt and send. Every write runs staticCall first.

## Tests
- `npm run compile` and `npm run typecheck` pass before every commit.
- lib/money.ts (salary to rate, estimate) has unit tests with node:test.
- scripts/spike.ts and scripts/claim.ts are the live end-to-end checks.
- Never claim a test passed without the user pasting its output.

## Git
- One commit per task: `P1-2: add stream list`.
- Never commit .env, keys or node_modules. Run `git status` and read it before every push.
