// Phase 0 proof, part 2: claim stream 0 and decrypt what arrived.
// Usage: npx tsx --env-file=.env scripts/claim.ts   (run after spike.ts and fund.mjs)
import fs from "node:fs";
import { ZamaSDK } from "@zama-fhe/sdk";
import { createConfig } from "@zama-fhe/sdk/ethers";
import { bscTestnet, node } from "@zama-fhe/sdk/node";
import { Contract, JsonRpcProvider, Wallet, getAddress } from "ethers";

async function main() {
  const rpc = process.env.BSC_TESTNET_RPC_URL!;
  const signer = new Wallet(process.env.DEPLOYER_PRIVATE_KEY!, new JsonRpcProvider(rpc));
  const payroll = getAddress(process.env.NEXT_PUBLIC_PAYROLL_ADDRESS!) as `0x${string}`;
  const { abi } = JSON.parse(fs.readFileSync("artifacts/ConfidentialPayroll.json", "utf8"));
  const contract = new Contract(payroll, abi, signer);

  await contract.claim.staticCall(0n);
  const tx = await contract.claim(0n);
  console.log("claim tx:", tx.hash);
  await tx.wait();

  const chain = { ...bscTestnet, network: rpc };
  const sdk = new ZamaSDK(createConfig({ chains: [chain], relayers: { [chain.id]: node() }, signer }));
  const [, , totalHandle] = await contract.getStreamHandles(0n);
  const clear = await sdk.decryption.decryptValues([{ encryptedValue: totalHandle, contractAddress: payroll }]);
  console.log("total claimed (base units):", Object.values(clear)[0], "(must be above 0)");
  sdk.terminate();
}

main().catch((error) => {
  console.error(error);
  console.error("cause:", error?.cause);
  process.exit(1);
});
