import { getAddress, isAddress } from "ethers";

const raw = process.env.NEXT_PUBLIC_PAYROLL_ADDRESS ?? "";

/** The only place the payroll address is defined. */
export const PAYROLL_ADDRESS = isAddress(raw) ? (getAddress(raw) as `0x${string}`) : null;
export const TOKEN_ADDRESS = "0xbD875FBC6048461f703691793049Da082CeF9e78" as const;
export const CHAIN_ID = 97;
