import {
  BrowserProvider,
  Contract,
  JsonRpcProvider,
  ZeroAddress,
  getAddress,
  isAddress,
  type InterfaceAbi,
} from "ethers";
import { CHAIN_ID } from "./contracts";
import { BSC_TESTNET_RPC, type WalletProvider } from "./wallet";

export type TxStage = "simulating" | "waiting for wallet" | "confirming";

export interface RunContractWriteParams {
  walletProvider: WalletProvider;
  signerAccount: `0x${string}`;
  contractAddress: string;
  abi: InterfaceAbi;
  method: string;
  args: readonly unknown[];
  onStage?: (stage: TxStage) => void;
}

export async function runContractWrite(params: RunContractWriteParams): Promise<`0x${string}`> {
  const { walletProvider, signerAccount, contractAddress, abi, method, args, onStage } = params;

  if (!isAddress(contractAddress)) {
    throw new Error("Target contract address is invalid.");
  }
  const target = getAddress(contractAddress);
  if (target === ZeroAddress) {
    throw new Error("Target contract address cannot be zero.");
  }

  const browser = new BrowserProvider(walletProvider);
  const walletNetwork = await browser.getNetwork();
  if (walletNetwork.chainId !== BigInt(CHAIN_ID)) {
    throw new Error(`Switch to BSC Testnet (chain ${CHAIN_ID}) first.`);
  }

  const readProvider = new JsonRpcProvider(BSC_TESTNET_RPC, CHAIN_ID);
  try {
    const readContract = new Contract(target, abi, readProvider);
    const readFn = readContract.getFunction(method);

    onStage?.("simulating");
    await readFn.staticCall(...args, { from: signerAccount });
    const estimatedGas = await readFn.estimateGas(...args, { from: signerAccount });
    const gasLimit = (estimatedGas * 120n) / 100n;

    const signer = await browser.getSigner();
    const writeContract = new Contract(target, abi, signer);
    const writeFn = writeContract.getFunction(method);

    onStage?.("waiting for wallet");
    const tx = (await writeFn(...args, { gasLimit })) as { hash: `0x${string}` };

    onStage?.("confirming");
    const receipt = await readProvider.waitForTransaction(tx.hash);
    if (!receipt || receipt.status !== 1) {
      throw new Error(`Transaction failed or was dropped: ${tx.hash}`);
    }
    return tx.hash;
  } finally {
    readProvider.destroy();
  }
}
