// Usage: node --env-file=.env scripts/deploy.mjs
import fs from "node:fs";
import { ContractFactory, JsonRpcProvider, Wallet } from "ethers";

const TOKEN = "0xbD875FBC6048461f703691793049Da082CeF9e78"; // cUSDCMock, BSC testnet

const provider = new JsonRpcProvider(process.env.BSC_TESTNET_RPC_URL);
if ((await provider.getNetwork()).chainId !== 97n) throw new Error("RPC is not BSC testnet (97)");

const wallet = new Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);
const { abi, bytecode } = JSON.parse(fs.readFileSync("artifacts/ConfidentialPayroll.json", "utf8"));
const contract = await new ContractFactory(abi, bytecode, wallet).deploy(TOKEN);
await contract.waitForDeployment();
console.log("PAYROLL_ADDRESS =", await contract.getAddress());
