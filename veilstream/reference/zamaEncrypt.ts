"use client";
import { ZamaSDK } from "@zama-fhe/sdk";
import { createConfig } from "@zama-fhe/sdk/ethers";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { web } from "@zama-fhe/sdk/web";
import { BrowserProvider, getAddress, type Eip1193Provider } from "ethers";
import { CHAIN_ID, PAYROLL_ADDRESS } from "./contracts";

type SdkProvider = Extract<Parameters<typeof createConfig>[0], { ethereum: unknown }>["ethereum"];

/** Create once per connected wallet; call sdk.terminate() on wallet or account change. */
export function createSdk(walletProvider: Eip1193Provider) {
  return new ZamaSDK(
    createConfig({
      chains: [bscTestnet],
      relayers: { [bscTestnet.id]: web() }, // encrypts in the SDK's own Web Worker
      ethereum: walletProvider as unknown as SdkProvider,
    }),
  );
}

export async function encryptRate(sdk: ZamaSDK, walletProvider: Eip1193Provider, rate: bigint) {
  if (!PAYROLL_ADDRESS) throw new Error("NEXT_PUBLIC_PAYROLL_ADDRESS is missing or invalid");
  const browser = new BrowserProvider(walletProvider);
  if ((await browser.getNetwork()).chainId !== BigInt(CHAIN_ID)) throw new Error("Switch to BSC Testnet (97)");
  const userAddress = getAddress(await (await browser.getSigner()).getAddress()) as `0x${string}`;

  const { encryptedValues, inputProof } = await sdk.encrypt({
    values: [{ type: "euint64", value: rate }],
    contractAddress: PAYROLL_ADDRESS,
    userAddress,
  });
  return { handle: encryptedValues[0], inputProof };
}
