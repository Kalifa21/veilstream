// Generates solc-js Standard JSON Input matching scripts/compile.mjs and submits
// to Etherscan API V2 (chainid=97) when BSCSCAN_API_KEY is set.
// Usage: NODE_OPTIONS='--dns-result-order=ipv4first --no-network-family-autoselection' npm run verify
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { setTimeout as sleep } from "node:timers/promises";
import { AbiCoder, ZeroAddress, getAddress, isAddress } from "ethers";

const require = createRequire(import.meta.url);
const solc = require("solc");

const TOKEN_ADDRESS = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const COMPILER_VERSION = "v0.8.24+commit.e11b9ed9";
const API_URL = "https://api.etherscan.io/v2/api?chainid=97";

const rawPayroll = process.env.NEXT_PUBLIC_PAYROLL_ADDRESS ?? "";
if (!isAddress(rawPayroll)) throw new Error("NEXT_PUBLIC_PAYROLL_ADDRESS is missing or invalid.");
const payroll = getAddress(rawPayroll);
if (payroll === ZeroAddress) throw new Error("NEXT_PUBLIC_PAYROLL_ADDRESS cannot be zero.");

const collectedSources = {
  "ConfidentialPayroll.sol": {
    content: fs.readFileSync("contracts/ConfidentialPayroll.sol", "utf8"),
  },
};

const findImports = (name) => {
  try {
    const content = fs.readFileSync(path.resolve("node_modules", name), "utf8");
    collectedSources[name] = { content };
    return { contents: content };
  } catch {
    return { error: `Not found: ${name}` };
  }
};

const settings = {
  evmVersion: "cancun",
  optimizer: { enabled: true, runs: 200 },
  outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
};

const initialInput = {
  language: "Solidity",
  sources: { "ConfidentialPayroll.sol": collectedSources["ConfidentialPayroll.sol"] },
  settings,
};

const out = JSON.parse(solc.compile(JSON.stringify(initialInput), { import: findImports }));
for (const e of out.errors ?? []) {
  if (e.severity === "error") console.error(e.formattedMessage);
}
if ((out.errors ?? []).some((e) => e.severity === "error")) process.exit(1);

const compiled = out.contracts["ConfidentialPayroll.sol"].ConfidentialPayroll;
const artifact = JSON.parse(fs.readFileSync("artifacts/ConfidentialPayroll.json", "utf8"));
const recomputedBytecode = "0x" + compiled.evm.bytecode.object;
if (recomputedBytecode !== artifact.bytecode) {
  throw new Error("Recompiled bytecode does not match artifacts/ConfidentialPayroll.json.");
}

const standardInput = {
  language: "Solidity",
  sources: collectedSources,
  settings: {
    evmVersion: "cancun",
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] } },
  },
};

// Confirm Standard JSON Input alone compiles identically with no import callback.
const checkOut = JSON.parse(solc.compile(JSON.stringify(standardInput)));
if ((checkOut.errors ?? []).some((e) => e.severity === "error")) {
  throw new Error("Standard JSON Input failed standalone compilation check.");
}
const checkBytecode =
  "0x" + checkOut.contracts["ConfidentialPayroll.sol"].ConfidentialPayroll.evm.bytecode.object;
if (checkBytecode !== artifact.bytecode) {
  throw new Error("Standard JSON Input bytecode mismatch.");
}

fs.mkdirSync("artifacts", { recursive: true });
fs.writeFileSync("artifacts/standard-input.json", JSON.stringify(standardInput, null, 2));

const constructorArgs = AbiCoder.defaultAbiCoder()
  .encode(["address"], [TOKEN_ADDRESS])
  .slice(2);

console.log(`Contract: ${payroll}`);
console.log(`Compiler: ${COMPILER_VERSION}`);
console.log(`Sources bundled: ${Object.keys(collectedSources).length}`);
console.log(`Bytecode match: exact (${compiled.evm.bytecode.object.length / 2} bytes)`);
console.log(`Constructor args (ABI-encoded, no 0x): ${constructorArgs}`);
console.log(`Saved: artifacts/standard-input.json`);

const apiKey = (process.env.BSCSCAN_API_KEY ?? "").trim();
if (!apiKey) {
  console.log("BSCSCAN_API_KEY is not set; skipping API submission.");
  console.log("Manual verify URL: https://testnet.bscscan.com/verifyContract");
  process.exit(0);
}

console.log("Submitting verification to Etherscan API V2 (chainid=97)...");
const submitBody = new URLSearchParams({
  apikey: apiKey,
  module: "contract",
  action: "verifysourcecode",
  contractaddress: payroll,
  sourceCode: JSON.stringify(standardInput),
  codeformat: "solidity-standard-json-input",
  contractname: "ConfidentialPayroll.sol:ConfidentialPayroll",
  compilerversion: COMPILER_VERSION,
  constructorArguements: constructorArgs,
});

const submitRes = await fetch(API_URL, {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: submitBody,
});
const submitJson = await submitRes.json();
console.log("Submit response:", submitJson.status, submitJson.message, submitJson.result);

if (submitJson.status !== "1") {
  console.error("Verification submission failed. You can also upload artifacts/standard-input.json manually at https://testnet.bscscan.com/verifyContract");
  process.exit(1);
}

const guid = submitJson.result;
for (let attempt = 1; attempt <= 12; attempt++) {
  await sleep(5_000);
  const pollRes = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      apikey: apiKey,
      module: "contract",
      action: "checkverifystatus",
      guid,
    }),
  });
  const pollJson = await pollRes.json();
  console.log(`Poll ${attempt}/12:`, pollJson.status, pollJson.message, pollJson.result);
  if (typeof pollJson.result === "string" && pollJson.result.toLowerCase().includes("pending")) {
    continue;
  }
  if (pollJson.status === "1") {
    console.log(`VERIFIED: https://testnet.bscscan.com/address/${payroll}#code`);
    process.exit(0);
  }
  console.error("Verification failed.");
  process.exit(1);
}

console.error("Timed out waiting for verification status.");
process.exit(1);
