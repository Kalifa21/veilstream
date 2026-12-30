# Encryption and decryption

The last build failed here. Follow this exactly.

## Status of this code
Compiled / type-checked on 29 Dec 2026 against @zama-fhe/sdk 3.10.0, @fhevm/solidity 0.14.9, ethers 6.18.
Live-verified on BSC Testnet (chain 97) in P0-4 (Node spike), P0-5 (fund + claim), and P0-6 (Chrome Web Worker spike).

## Correct API
- Chain preset: import { bscTestnet } from "@zama-fhe/sdk/chains" (also exported by /node, NOT by /web).
- Browser: relayers: { [bscTestnet.id]: web() } from "@zama-fhe/sdk/web". The SDK already encrypts in a Web Worker. Do not write your own worker.
- Node: node() from "@zama-fhe/sdk/node".
- Config: createConfig from "@zama-fhe/sdk/ethers", with { ethereum } in the browser or { signer } in Node.
- Encrypt: sdk.encrypt({ values: [{ type: "euint64", value: bigint }], contractAddress, userAddress })
- Result: { encryptedValues, inputProof }. The field is encryptedValues, not "handles".
- Decrypt: sdk.decryption.decryptValues([{ encryptedValue, contractAddress }])
- Clean up: sdk.terminate()

Do not use: fhevmjs, @zama-fhe/relayer-sdk, createInstance, SepoliaConfig, or any snippet written for Sepolia.

## Files to copy
- reference/zamaEncrypt.ts -> lib/zamaEncrypt.ts
- reference/contracts.ts   -> lib/contracts.ts
- reference/spike.ts       -> scripts/spike.ts

## Browser rules
- Every file importing the SDK is a client file ("use client") and is loaded with next/dynamic ssr:false or imported inside an event handler.
- Use the EIP-6963 provider the user picked, not window.ethereum, for both the SDK and ethers.
- On account or chain change: terminate the SDK and create a new one.
- Show stages: preparing keys, encrypting, simulating, waiting for wallet, confirming.
- The first run downloads large keys and WASM; say so in the UI.

## If the worker fails under Turbopack
1. Read the console for the worker error.
2. Copy node_modules/@zama-fhe/sdk/dist/esm/encrypt.worker.js to public/ and pass web({ offloadWorker: "/encrypt.worker.js" }).
3. To isolate the cause only, try web({ offloadEncrypt: false }).
VERIFY whether COOP/COEP headers are needed; do not add them unless an error asks for it.
Observed in P0-6 (Next.js 16.5.3 Turbopack): `encrypt.worker.js` spawned cleanly without copying to `public/`, and logged a non-fatal warning asking for `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` to enable WASM threads. Single-threaded worker encryption still succeeded with a smooth UI. Consider adding those headers (or keeping single-threaded if incompatible with external assets) during Phase 2.

## Debug order (always this order)
1. Node spike works? If not, it is config, RPC, relayer or versions. Do not touch the frontend.
2. Print error.code, error.message and error.cause. The cause holds the real reason.
3. Chain is 97? contractAddress equals the deployed payroll? userAddress equals the sender?
4. staticCall before sending.

## Payslip live estimate
After one decrypt: estimate = banked + rate * (now - lastCheckpoint), only while active. Label it "estimate".

## Auditor delegation
- Grant: sdk.delegations.delegateDecryption({ contractAddress: PAYROLL_ADDRESS, delegateAddress, expirationDate })
- Revoke: sdk.delegations.revokeDelegation({ contractAddress: PAYROLL_ADDRESS, delegateAddress })
- Auditor reads: sdk.decryption.delegatedDecryptValues([{ encryptedValue, contractAddress }], delegatorAddress)
- Expiry must be at least 1 hour ahead. A new grant can take a while to propagate; handle DelegationNotPropagatedError with a retry.
- Scope: an employer's delegation covers every stream of theirs in this contract. Say this in the UI.
Live-verified on BSC Testnet (chain 97) in P2-6 (`delegateDecryption`, `revokeDelegation`, `delegatedDecryptValues`, and post-revoke denial).

## Salary units
perSecond = monthlyAmountInBaseUnits / 2_592_000n  (6 decimals, 30-day month, rounds down).
Reject 0. Show the user the real monthly figure after rounding. MAX_RATE is 1_000_000_000 units per second.
