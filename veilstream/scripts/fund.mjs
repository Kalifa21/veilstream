// Employer setup: mint test USDC -> approve -> wrap -> setOperator.
// Usage: node --env-file=.env scripts/fund.mjs
// VERIFY on testnet.bscscan.com that USDCMock exposes mint(address,uint256) before running.
import { Contract, JsonRpcProvider, Wallet, parseUnits } from "ethers";

const WRAPPER = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const provider = new JsonRpcProvider(process.env.BSC_TESTNET_RPC_URL);
const wallet = new Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);
const payroll = process.env.NEXT_PUBLIC_PAYROLL_ADDRESS;

const wrapper = new Contract(
  WRAPPER,
  [
    "function underlying() view returns (address)",
    "function wrap(address to, uint256 amount)",
    "function setOperator(address operator, uint48 until)",
  ],
  wallet,
);
const usdc = new Contract(
  await wrapper.underlying(),
  [
    "function mint(address to, uint256 amount)",
    "function approve(address spender, uint256 amount) returns (bool)",
    "function decimals() view returns (uint8)",
  ],
  wallet,
);

const amount = parseUnits("1000", await usdc.decimals());
const send = async (label, promise) => {
  const tx = await promise;
  console.log(label, tx.hash);
  await tx.wait();
};

await send("mint", usdc.mint(wallet.address, amount));
await send("approve", usdc.approve(WRAPPER, amount));
await send("wrap", wrapper.wrap(wallet.address, amount));
await send("setOperator", wrapper.setOperator(payroll, Math.floor(Date.now() / 1000) + 30 * 86400));
