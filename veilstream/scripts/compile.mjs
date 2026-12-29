// Usage: node scripts/compile.mjs  (writes artifacts/ConfidentialPayroll.json)
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const solc = require("solc");

const input = {
  language: "Solidity",
  sources: {
    "ConfidentialPayroll.sol": { content: fs.readFileSync("contracts/ConfidentialPayroll.sol", "utf8") },
  },
  settings: {
    evmVersion: "cancun",
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
  },
};

const findImports = (name) => {
  try {
    return { contents: fs.readFileSync(path.resolve("node_modules", name), "utf8") };
  } catch {
    return { error: `Not found: ${name}` };
  }
};

const out = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }));
for (const e of out.errors ?? []) console.log(e.formattedMessage);
if ((out.errors ?? []).some((e) => e.severity === "error")) process.exit(1);

const c = out.contracts["ConfidentialPayroll.sol"].ConfidentialPayroll;
fs.mkdirSync("artifacts", { recursive: true });
fs.writeFileSync(
  "artifacts/ConfidentialPayroll.json",
  JSON.stringify({ abi: c.abi, bytecode: "0x" + c.evm.bytecode.object }, null, 2),
);
console.log("Compiled. Bytecode bytes:", c.evm.bytecode.object.length / 2);
