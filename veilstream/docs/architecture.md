# Architecture

## Stack (simplest that works)
- Contract: Solidity 0.8.24, @fhevm/solidity 0.14.9, ZamaBscConfig. Compiled with solc-js, deployed with ethers. No Hardhat, no Foundry.
- Frontend: Next.js App Router (Turbopack), TypeScript, ethers v6, @zama-fhe/sdk 3.10.0.
- No backend, no database. State is read from the chain.

Why no Hardhat: its FHEVM plugins are tied to specific library versions, and a mismatch is an easy way to break the build. Tests run as live testnet scripts.

## Addresses (chain 97)
| Item | Address |
|---|---|
| cUSDCMock (6 decimals) | 0xbD875FBC6048461f703691793049Da082CeF9e78 |
| USDCMock (underlying) | 0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC |
| Zama confidential registry | 0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43 |

Never use 0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639: it is cUSDCMock on Sepolia, not BSC.

## Data model
Stream { employer, employee, uint64 lastCheckpoint, bool active, euint64 rate, euint64 banked, euint64 totalClaimed }
accrued = banked + rate * min(now - lastCheckpoint, 365 days)   (the second term is 0 while paused)

## Contract API (source of truth: reference/ConfidentialPayroll.sol)
createStream, claim, setStreamActive, getStreamMeta, getStreamHandles, streamCount, confidentialToken.
There is no grantAuditAccess: auditors use Zama's expiring, revocable user-decryption delegation from the frontend.

## Rules that must never break
1. createStream never calls the token.
2. Proofs bind to (PAYROLL_ADDRESS, connected signer, chain 97). PAYROLL_ADDRESS is defined only in lib/contracts.ts.
3. Every new ciphertext handle that is stored gets allowThis, allow(employer), allow(employee).
4. claim: allowTransient to the token before the transfer; add the RETURNED amount to totalClaimed; keep the unpaid rest in banked. The token can send 0 without reverting.
5. Only the employee claims. Only the employer pauses or resumes. Pausing never removes earned pay.
6. Rate is clamped to MAX_RATE; elapsed time to MAX_ELAPSED (encrypted math wraps silently). Time beyond 365 days without a claim or pause is not paid; document this.
7. Never log or display a plaintext salary except to a user who decrypted it themselves.

## Known failure modes
| Symptom | Likely cause |
|---|---|
| claim reverts ERC7984UnauthorizedSpender | employer has not run setOperator, or it expired |
| claim reverts ERC7984ZeroBalance | employer never held cUSDCMock |
| claim succeeds but nothing arrives | employer balance below the amount due; it stays in banked |
| createStream reverts in staticCall | proof made for another contract, signer or chain |
| Compile error: ZamaBscConfig not found | wrong @fhevm/solidity version (the npm "latest" 0.13.4 lacks it) |
