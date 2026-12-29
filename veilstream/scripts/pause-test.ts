// Live testnet pause test on stream 0: earned pay is claimable while paused,
// and paused time adds 0 pay. Leaves stream 0 paused afterward.
// Usage: NODE_OPTIONS='--dns-result-order=ipv4first --no-network-family-autoselection' npm run check:pause
import fs from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { ZamaSDK } from "@zama-fhe/sdk";
import { createConfig } from "@zama-fhe/sdk/ethers";
import { bscTestnet, node } from "@zama-fhe/sdk/node";
import {
  Contract,
  JsonRpcProvider,
  Wallet,
  ZeroAddress,
  getAddress,
  isAddress,
  type InterfaceAbi,
} from "ethers";

const CHAIN_ID = 97n;
const STREAM_ID = 0n;
const WAIT_MS = 12_000;

interface Artifact {
  abi: InterfaceAbi;
}

function asBigInt(value: unknown, label: string): bigint {
  if (typeof value === "bigint") return value;
  throw new Error(`${label}: expected bigint from decryptValues, got ${typeof value}`);
}

async function decryptHandle(
  sdk: ZamaSDK,
  payroll: `0x${string}`,
  handle: `0x${string}`,
  label: string,
): Promise<bigint> {
  const clear = await sdk.decryption.decryptValues([
    { encryptedValue: handle, contractAddress: payroll },
  ]);
  return asBigInt(Object.values(clear)[0], label);
}

async function main(): Promise<void> {
  const rpc = process.env.BSC_TESTNET_RPC_URL;
  const pk = process.env.DEPLOYER_PRIVATE_KEY;
  const rawPayroll = process.env.NEXT_PUBLIC_PAYROLL_ADDRESS ?? "";
  if (!rpc) throw new Error("BSC_TESTNET_RPC_URL is missing.");
  if (!pk) throw new Error("DEPLOYER_PRIVATE_KEY is missing.");
  if (!isAddress(rawPayroll)) throw new Error("NEXT_PUBLIC_PAYROLL_ADDRESS is missing or invalid.");
  const payroll = getAddress(rawPayroll) as `0x${string}`;
  if (payroll === ZeroAddress) throw new Error("NEXT_PUBLIC_PAYROLL_ADDRESS cannot be zero.");

  const provider = new JsonRpcProvider(rpc);
  let sdk: ZamaSDK | null = null;
  try {
    const network = await provider.getNetwork();
    if (network.chainId !== CHAIN_ID) {
      throw new Error(`Expected chain ${CHAIN_ID.toString()}, got ${network.chainId.toString()}`);
    }

    const signer = new Wallet(pk, provider);
    const signerAddr = getAddress(signer.address);
    const artifact = JSON.parse(
      fs.readFileSync("artifacts/ConfidentialPayroll.json", "utf8"),
    ) as Artifact;
    const contract = new Contract(payroll, artifact.abi, signer);

    const [employer, employee, initialCheckpoint, initialActive] = (await contract.getStreamMeta(
      STREAM_ID,
    )) as [string, string, bigint, boolean];
    if (getAddress(employer) !== signerAddr || getAddress(employee) !== signerAddr) {
      throw new Error("Stream 0 must be a self-stream owned by the deployer wallet.");
    }
    if (!initialActive) {
      throw new Error("Stream 0 is already paused. Resume it before running pause-test.");
    }

    const chain = { ...bscTestnet, network: rpc };
    sdk = new ZamaSDK(createConfig({ chains: [chain], relayers: { [chain.id]: node() }, signer }));

    const [, , initialTotalHandle] = (await contract.getStreamHandles(STREAM_ID)) as [
      `0x${string}`,
      `0x${string}`,
      `0x${string}`,
    ];
    const beforeClaimed = await decryptHandle(sdk, payroll, initialTotalHandle, "beforeClaimed");
    console.log(
      `1/4 stream 0 active=true lastCheckpoint=${initialCheckpoint.toString()} beforeClaimed=${beforeClaimed.toString()}`,
    );

    await contract.setStreamActive.staticCall(STREAM_ID, false);
    const pauseTx = (await contract.setStreamActive(STREAM_ID, false)) as {
      hash: string;
      wait: () => Promise<unknown>;
    };
    console.log(`pause tx: ${pauseTx.hash}`);
    await pauseTx.wait();

    const [, , pauseCheckpoint, activeAfterPause] = (await contract.getStreamMeta(STREAM_ID)) as [
      string,
      string,
      bigint,
      boolean,
    ];
    if (activeAfterPause) throw new Error("Expected stream 0 to be paused after setStreamActive(false).");

    const [, bankedAtPauseHandle] = (await contract.getStreamHandles(STREAM_ID)) as [
      `0x${string}`,
      `0x${string}`,
      `0x${string}`,
    ];
    const bankedAtPause = await decryptHandle(sdk, payroll, bankedAtPauseHandle, "bankedAtPause");
    console.log(
      `2/4 paused at ${pauseCheckpoint.toString()}; bankedAtPause=${bankedAtPause.toString()}`,
    );
    if (bankedAtPause <= 0n) {
      throw new Error("Expected bankedAtPause > 0n after elapsed active time.");
    }

    console.log(`waiting ${WAIT_MS / 1000}s while paused...`);
    await sleep(WAIT_MS);

    await contract.claim.staticCall(STREAM_ID);
    const claim1Tx = (await contract.claim(STREAM_ID)) as {
      hash: string;
      wait: () => Promise<unknown>;
    };
    console.log(`claim #1 tx: ${claim1Tx.hash}`);
    await claim1Tx.wait();

    const [, bankedAfter1Handle, totalAfter1Handle] = (await contract.getStreamHandles(
      STREAM_ID,
    )) as [`0x${string}`, `0x${string}`, `0x${string}`];
    const bankedAfter1 = await decryptHandle(sdk, payroll, bankedAfter1Handle, "bankedAfter1");
    const totalAfter1 = await decryptHandle(sdk, payroll, totalAfter1Handle, "totalAfter1");
    const delta1 = totalAfter1 - beforeClaimed;
    const [, , cpAfter1] = (await contract.getStreamMeta(STREAM_ID)) as [
      string,
      string,
      bigint,
      boolean,
    ];
    console.log(
      `3/4 claim #1 cp=${cpAfter1.toString()} (elapsedPaused=${(cpAfter1 - pauseCheckpoint).toString()}s) delta1=${delta1.toString()} bankedAfter1=${bankedAfter1.toString()}`,
    );
    if (delta1 !== bankedAtPause) {
      throw new Error(
        `Claim #1 mismatch: expected delta1 === bankedAtPause (${bankedAtPause.toString()}), got ${delta1.toString()}`,
      );
    }
    if (bankedAfter1 !== 0n) {
      throw new Error(`Expected bankedAfter1 === 0n, got ${bankedAfter1.toString()}`);
    }

    console.log(`waiting ${WAIT_MS / 1000}s while still paused...`);
    await sleep(WAIT_MS);

    await contract.claim.staticCall(STREAM_ID);
    const claim2Tx = (await contract.claim(STREAM_ID)) as {
      hash: string;
      wait: () => Promise<unknown>;
    };
    console.log(`claim #2 tx: ${claim2Tx.hash}`);
    await claim2Tx.wait();

    const [, bankedAfter2Handle, totalAfter2Handle] = (await contract.getStreamHandles(
      STREAM_ID,
    )) as [`0x${string}`, `0x${string}`, `0x${string}`];
    const bankedAfter2 = await decryptHandle(sdk, payroll, bankedAfter2Handle, "bankedAfter2");
    const totalAfter2 = await decryptHandle(sdk, payroll, totalAfter2Handle, "totalAfter2");
    const delta2 = totalAfter2 - totalAfter1;
    const [, , cpAfter2] = (await contract.getStreamMeta(STREAM_ID)) as [
      string,
      string,
      bigint,
      boolean,
    ];
    console.log(
      `4/4 claim #2 cp=${cpAfter2.toString()} (elapsedPaused=${(cpAfter2 - cpAfter1).toString()}s) delta2=${delta2.toString()} bankedAfter2=${bankedAfter2.toString()}`,
    );
    if (delta2 !== 0n) {
      throw new Error(`Expected delta2 === 0n while paused, got ${delta2.toString()}`);
    }
    if (bankedAfter2 !== 0n) {
      throw new Error(`Expected bankedAfter2 === 0n while paused, got ${bankedAfter2.toString()}`);
    }

    console.log("PASS: earned amount claimed in full while paused; paused time added 0.");
  } finally {
    sdk?.terminate();
    provider.destroy();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  if (typeof err === "object" && err !== null && "cause" in err) {
    console.error("cause:", (err as { cause?: unknown }).cause);
  }
  process.exit(1);
});
