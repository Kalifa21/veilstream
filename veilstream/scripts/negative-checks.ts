// Read-only negative checks against deployed ConfidentialPayroll (zero gas, no private key).
// Usage: npm run check:negative
import fs from "node:fs";
import {
  Contract,
  ContractFactory,
  Interface,
  JsonRpcProvider,
  ZeroAddress,
  getAddress,
  isAddress,
  type InterfaceAbi,
} from "ethers";

const CHAIN_ID = 97n;
const OUTSIDER = "0x000000000000000000000000000000000000dEaD";

interface Artifact {
  abi: InterfaceAbi;
  bytecode: string;
}

interface EthersErrorLike {
  data?: unknown;
  message?: string;
  info?: { error?: { data?: unknown } };
}

function extractRevertData(err: unknown): string | null {
  if (typeof err !== "object" || err === null) return null;
  const e = err as EthersErrorLike;
  if (typeof e.data === "string" && e.data.startsWith("0x")) return e.data;
  const nested = e.info?.error?.data;
  if (typeof nested === "string" && nested.startsWith("0x")) return nested;
  return null;
}

async function expectCustomError(
  label: string,
  iface: Interface,
  expectedError: string,
  action: () => Promise<unknown>,
): Promise<void> {
  try {
    await action();
  } catch (err) {
    const data = extractRevertData(err);
    if (!data) {
      throw new Error(`${label}: reverted without revert data (${String(err)})`);
    }
    const parsed = iface.parseError(data);
    if (!parsed || parsed.name !== expectedError) {
      throw new Error(
        `${label}: expected custom error ${expectedError}, got ${parsed?.name ?? data}`,
      );
    }
    console.log(`PASS ${label} -> reverted ${parsed.name}()`);
    return;
  }
  throw new Error(`${label}: expected revert ${expectedError}, but call succeeded`);
}

async function main(): Promise<void> {
  const rpc = process.env.BSC_TESTNET_RPC_URL || "https://bsc-testnet.bnbchain.org";
  const rawPayroll = process.env.NEXT_PUBLIC_PAYROLL_ADDRESS ?? "";
  if (!isAddress(rawPayroll)) {
    throw new Error("NEXT_PUBLIC_PAYROLL_ADDRESS is missing or invalid.");
  }
  const payroll = getAddress(rawPayroll);
  if (payroll === ZeroAddress) {
    throw new Error("NEXT_PUBLIC_PAYROLL_ADDRESS cannot be the zero address.");
  }

  const provider = new JsonRpcProvider(rpc);
  try {
    const network = await provider.getNetwork();
    if (network.chainId !== CHAIN_ID) {
      throw new Error(`Expected chain ${CHAIN_ID.toString()}, got ${network.chainId.toString()}`);
    }

    const artifact = JSON.parse(
      fs.readFileSync("artifacts/ConfidentialPayroll.json", "utf8"),
    ) as Artifact;
    const iface = new Interface(artifact.abi);
    const contract = new Contract(payroll, artifact.abi, provider);

    const streamCount = (await contract.streamCount()) as bigint;
    if (streamCount === 0n) {
      throw new Error("No streams exist yet on payroll contract.");
    }

    await expectCustomError("outsider claim(0)", iface, "NotEmployee", () =>
      provider.call({
        to: payroll,
        from: OUTSIDER,
        data: iface.encodeFunctionData("claim", [0n]),
      }),
    );

    await expectCustomError("outsider setStreamActive(0, false)", iface, "NotEmployer", () =>
      provider.call({
        to: payroll,
        from: OUTSIDER,
        data: iface.encodeFunctionData("setStreamActive", [0n, false]),
      }),
    );

    if (streamCount > 1n) {
      const [employer, employee] = (await contract.getStreamMeta(1n)) as [
        string,
        string,
        bigint,
        boolean,
      ];
      if (getAddress(employer) !== getAddress(employee)) {
        await expectCustomError("employer claim(1)", iface, "NotEmployee", () =>
          provider.call({
            to: payroll,
            from: employer,
            data: iface.encodeFunctionData("claim", [1n]),
          }),
        );
        await expectCustomError("employee setStreamActive(1, false)", iface, "NotEmployer", () =>
          provider.call({
            to: payroll,
            from: employee,
            data: iface.encodeFunctionData("setStreamActive", [1n, false]),
          }),
        );
      }
    }

    const factory = new ContractFactory(artifact.abi, artifact.bytecode);
    const deployTx = await factory.getDeployTransaction(ZeroAddress);
    await expectCustomError("constructor(address(0))", iface, "ZeroAddress", () =>
      provider.call({ data: deployTx.data }),
    );

    console.log("All negative checks passed.");
  } finally {
    provider.destroy();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
