// Phase 0 proof: encrypt -> createStream -> decrypt. No browser involved.
// Usage: npx tsx --env-file=.env scripts/spike.ts
import fs from "node:fs";
import { ZamaSDK } from "@zama-fhe/sdk";
import { createConfig } from "@zama-fhe/sdk/ethers";
import { bscTestnet, node } from "@zama-fhe/sdk/node";
import { Contract, JsonRpcProvider, Wallet, getAddress } from "ethers";

async function main() {
  const rpc = process.env.BSC_TESTNET_RPC_URL!;
  const provider = new JsonRpcProvider(rpc);
  const signer = new Wallet(process.env.DEPLOYER_PRIVATE_KEY!, provider);
  const payroll = getAddress(process.env.NEXT_PUBLIC_PAYROLL_ADDRESS!) as `0x${string}`;
  const user = getAddress(signer.address) as `0x${string}`;

  const chain = { ...bscTestnet, network: rpc };
  const sdk = new ZamaSDK(createConfig({ chains: [chain], relayers: { [chain.id]: node() }, signer }));

  console.log("1/4 encrypting...");
  const { encryptedValues, inputProof } = await sdk.encrypt({
    values: [{ type: "euint64", value: 385n }],
    contractAddress: payroll,
    userAddress: user,
  });
  console.log("handle:", encryptedValues[0], "proof bytes:", (inputProof.length - 2) / 2);

  const { abi } = JSON.parse(fs.readFileSync("artifacts/ConfidentialPayroll.json", "utf8"));
  const contract = new Contract(payroll, abi, signer);

  console.log("2/4 staticCall...");
  const id: bigint = await contract.createStream.staticCall(user, encryptedValues[0], inputProof);

  console.log("3/4 sending...");
  const tx = await contract.createStream(user, encryptedValues[0], inputProof);
  console.log("tx:", tx.hash);
  await tx.wait();

  console.log("4/4 decrypting...");
  const [rateHandle] = await contract.getStreamHandles(id);
  const clear = await sdk.decryption.decryptValues([{ encryptedValue: rateHandle, contractAddress: payroll }]);
  console.log("decrypted rate:", Object.values(clear)[0], "(expected 385)");
  sdk.terminate();
}

main().catch((error) => {
  console.error(error);
  console.error("cause:", error?.cause);
  process.exit(1);
});
