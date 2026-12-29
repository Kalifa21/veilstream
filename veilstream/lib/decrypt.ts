import type { ZamaSDK } from "@zama-fhe/sdk";
import { ZeroHash } from "ethers";
import { PAYROLL_ADDRESS } from "./contracts";
import type { StreamRecord } from "./streams";

export interface ClearStreamFigures {
  rate: bigint;
  banked: bigint;
  totalClaimed: bigint;
}

function readBigIntByHandle(
  map: Record<string, unknown>,
  handle: `0x${string}`,
  label: string,
): bigint {
  let raw: unknown = map[handle];
  if (raw === undefined) {
    const lower = handle.toLowerCase();
    for (const [key, value] of Object.entries(map)) {
      if (key.toLowerCase() === lower) {
        raw = value;
        break;
      }
    }
  }
  if (typeof raw === "bigint") return raw;
  throw new Error(`Could not read decrypted ${label} value from relayer response.`);
}

function assertHandles(stream: StreamRecord): `0x${string}` {
  if (!PAYROLL_ADDRESS) {
    throw new Error("NEXT_PUBLIC_PAYROLL_ADDRESS is missing or invalid.");
  }
  if (
    stream.rateHandle === ZeroHash ||
    stream.bankedHandle === ZeroHash ||
    stream.totalClaimedHandle === ZeroHash
  ) {
    throw new Error("One or more encrypted stream handles are empty.");
  }
  return PAYROLL_ADDRESS;
}

/** Decrypts rate, banked, and totalClaimed in a single call (one wallet permit). */
export async function decryptStreamFigures(
  sdk: ZamaSDK,
  stream: StreamRecord,
): Promise<ClearStreamFigures> {
  const contractAddress = assertHandles(stream);
  const result = await sdk.decryption.decryptValues([
    { encryptedValue: stream.rateHandle, contractAddress },
    { encryptedValue: stream.bankedHandle, contractAddress },
    { encryptedValue: stream.totalClaimedHandle, contractAddress },
  ]);
  const map = result as Record<string, unknown>;
  return {
    rate: readBigIntByHandle(map, stream.rateHandle, "rate"),
    banked: readBigIntByHandle(map, stream.bankedHandle, "banked"),
    totalClaimed: readBigIntByHandle(map, stream.totalClaimedHandle, "totalClaimed"),
  };
}

/** Delegated auditor decryption using an active expiring delegation from delegatorAddress. */
export async function delegatedDecryptStreamFigures(
  sdk: ZamaSDK,
  stream: StreamRecord,
  delegatorAddress: `0x${string}`,
): Promise<ClearStreamFigures> {
  const contractAddress = assertHandles(stream);
  const result = await sdk.decryption.delegatedDecryptValues(
    [
      { encryptedValue: stream.rateHandle, contractAddress },
      { encryptedValue: stream.bankedHandle, contractAddress },
      { encryptedValue: stream.totalClaimedHandle, contractAddress },
    ],
    delegatorAddress,
  );
  const map = result as Record<string, unknown>;
  return {
    rate: readBigIntByHandle(map, stream.rateHandle, "rate"),
    banked: readBigIntByHandle(map, stream.bankedHandle, "banked"),
    totalClaimed: readBigIntByHandle(map, stream.totalClaimedHandle, "totalClaimed"),
  };
}
