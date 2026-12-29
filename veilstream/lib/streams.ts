import { Contract, JsonRpcProvider, getAddress } from "ethers";
import { PAYROLL_ABI } from "./abis";
import { CHAIN_ID, PAYROLL_ADDRESS } from "./contracts";
import { BSC_TESTNET_RPC } from "./wallet";

export interface StreamRecord {
  id: bigint;
  employer: `0x${string}`;
  employee: `0x${string}`;
  lastCheckpoint: bigint;
  active: boolean;
  rateHandle: `0x${string}`;
  bankedHandle: `0x${string}`;
  totalClaimedHandle: `0x${string}`;
}

/** Reads every stream by looping 0..streamCount-1 (avoids public RPC eth_getLogs limits). */
export async function fetchAllStreams(): Promise<StreamRecord[]> {
  if (!PAYROLL_ADDRESS) {
    throw new Error("NEXT_PUBLIC_PAYROLL_ADDRESS is missing or invalid.");
  }

  const provider = new JsonRpcProvider(BSC_TESTNET_RPC, CHAIN_ID);
  try {
    const contract = new Contract(PAYROLL_ADDRESS, PAYROLL_ABI, provider);
    const count = (await contract.streamCount()) as bigint;
    const indices: bigint[] = [];
    for (let i = 0n; i < count; i++) {
      indices.push(i);
    }

    const streams = await Promise.all(
      indices.map(async (id): Promise<StreamRecord> => {
        const [meta, handles] = await Promise.all([
          contract.getStreamMeta(id) as Promise<[string, string, bigint, boolean]>,
          contract.getStreamHandles(id) as Promise<[`0x${string}`, `0x${string}`, `0x${string}`]>,
        ]);
        return {
          id,
          employer: getAddress(meta[0]) as `0x${string}`,
          employee: getAddress(meta[1]) as `0x${string}`,
          lastCheckpoint: meta[2],
          active: meta[3],
          rateHandle: handles[0],
          bankedHandle: handles[1],
          totalClaimedHandle: handles[2],
        };
      }),
    );

    return streams.sort((a, b) => (a.id > b.id ? -1 : a.id < b.id ? 1 : 0));
  } finally {
    provider.destroy();
  }
}

export function formatCheckpointTime(unixSeconds: bigint): string {
  const ms = Number(unixSeconds) * 1000;
  if (!Number.isFinite(ms) || ms <= 0) return "—";
  return new Date(ms).toLocaleString();
}
