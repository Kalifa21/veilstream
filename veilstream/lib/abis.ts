/** Minimal ABIs for deployed BSC Testnet contracts (verified live in P0-5 and P2-2). */

export const WRAPPER_ABI = [
  "function underlying() view returns (address)",
  "function decimals() view returns (uint8)",
  "function wrap(address to, uint256 amount)",
  "function setOperator(address operator, uint48 until)",
  "function isOperator(address holder, address spender) view returns (bool)",
  "function confidentialBalanceOf(address account) view returns (bytes32)",
] as const;

export const USDC_ABI = [
  "function decimals() view returns (uint8)",
  "function balanceOf(address account) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function mint(address to, uint256 amount)",
  "function approve(address spender, uint256 amount) returns (bool)",
] as const;

export const PAYROLL_ABI = [
  "function createStream(address employee, bytes32 encryptedRate, bytes inputProof) returns (uint256)",
  "function claim(uint256 streamId)",
  "function setStreamActive(uint256 streamId, bool active)",
  "function getStreamMeta(uint256 streamId) view returns (address employer, address employee, uint64 lastCheckpoint, bool active)",
  "function getStreamHandles(uint256 streamId) view returns (bytes32 rate, bytes32 banked, bytes32 totalClaimed)",
  "function streamCount() view returns (uint256)",
  "function confidentialToken() view returns (address)",
] as const;
