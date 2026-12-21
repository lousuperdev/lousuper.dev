import { describe, it, expect } from "vitest";
import {
  DEFAULT_BUCKETS,
  SIM_ACCOUNT,
  SIM_FRIEND,
  TEACHING_TOKEN_BYTECODE,
  TEACHING_TOKEN_SOURCE,
  TESTNETS,
  analyzeTokenomics,
  assertTestnetChain,
  buildDeployData,
  buildUnlockTimeline,
  computeContractAddress,
  encodeBalanceOf,
  encodeConstructorArgs,
  encodeTransfer,
  fromRawUnits,
  isTestnetChain,
  padAddress,
  parseUint256,
  simulateDeploy,
  simulateTransfer,
  toRawUnits,
  unlockedFraction,
  type AllocationBucket,
} from "@/lib/tools/coinlab";

// ----------------------------------------------------------------------
// The guardrail — a tested behavior, not copy. Mainnet is refused.
// ----------------------------------------------------------------------

describe("coin lab testnet guardrail", () => {
  it("refuses Ethereum mainnet by name", () => {
    expect(() => assertTestnetChain(1)).toThrow(/Refused/);
    expect(() => assertTestnetChain(1)).toThrow(/Ethereum mainnet/);
  });

  it("refuses every other well-known mainnet", () => {
    for (const id of [10, 56, 137, 8453, 42161, 43114]) {
      expect(() => assertTestnetChain(id), `chain ${id}`).toThrow(/Refused/);
      expect(isTestnetChain(id)).toBe(false);
    }
  });

  it("refuses unknown chains rather than improvising", () => {
    expect(() => assertTestnetChain(999999)).toThrow(/Refused/);
    expect(() => assertTestnetChain(31337)).toThrow(/Refused/);
  });

  it("accepts exactly the teaching testnets", () => {
    for (const t of TESTNETS) {
      expect(assertTestnetChain(t.chainId).name).toBe(t.name);
      expect(isTestnetChain(t.chainId)).toBe(true);
    }
    expect(TESTNETS.map((t) => t.chainId)).toEqual([11155111, 84532, 421614, 80002]);
  });
});

// ----------------------------------------------------------------------
// ABI encoding + address math
// ----------------------------------------------------------------------

describe("coin lab encoding", () => {
  it("encodes the constructor arguments with correct offsets", () => {
    const encoded = encodeConstructorArgs("Tutorial Token", "TUT", BigInt(1000000), 18);
    const slot = (i: number) => encoded.slice(i * 64, (i + 1) * 64);
    expect(parseInt(slot(0), 16)).toBe(128); // name tail offset
    expect(parseInt(slot(1), 16)).toBe(192); // symbol tail: 128 + 32 (len) + 32 (one data slot)
    expect(parseInt(slot(2), 16)).toBe(1000000);
    expect(parseInt(slot(3), 16)).toBe(18);
    expect(parseInt(slot(4), 16)).toBe(14); // "Tutorial Token" length
    expect(slot(5).startsWith("5475746f7269616c20546f6b656e")).toBe(true); // utf8 hex
    expect(parseInt(slot(6), 16)).toBe(3);
    expect(slot(7).startsWith("545554")).toBe(true); // "TUT"
    const data = buildDeployData({ name: "Tutorial Token", symbol: "TUT", supplyWhole: BigInt(1000000), decimals: 18 });
    expect(data.startsWith(TEACHING_TOKEN_BYTECODE)).toBe(true);
    expect(data.length).toBe(TEACHING_TOKEN_BYTECODE.length + encoded.length);
  });

  it("builds transfer and balanceOf calldata with the canonical selectors", () => {
    const to = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";
    const transfer = encodeTransfer(to, BigInt(250));
    expect(transfer.startsWith("0xa9059cbb")).toBe(true);
    expect(transfer.slice(10, 74)).toBe(padAddress(to));
    expect(parseUint256("0x" + transfer.slice(74))).toBe(BigInt(250));
    expect(encodeBalanceOf(to)).toBe("0x70a08231" + padAddress(to));
    expect(() => padAddress("0x123")).toThrow();
  });

  it("converts whole tokens to raw units and back", () => {
    expect(toRawUnits("12.5", 18)).toBe(BigInt("12500000000000000000"));
    expect(toRawUnits("3", 6)).toBe(BigInt(3000000));
    expect(fromRawUnits(BigInt("12500000000000000000"), 18)).toBe("12.5");
    expect(fromRawUnits(BigInt(1000000), 6)).toBe("1");
    expect(fromRawUnits(BigInt(0), 18)).toBe("0");
  });

  it("computes contract addresses like ethers does (incl. the Hardhat vector)", () => {
    expect(computeContractAddress("0x6ac7ea33f8831ea9dcc53393aaa88b25a785dbf0", 0)).toBe("0xcd234a471b72ba2f1ccf0a70fcaba648a5eecd8d");
    expect(computeContractAddress("0x6ac7ea33f8831ea9dcc53393aaa88b25a785dbf0", 1)).toBe("0x343c43a37d37dff08ae8c4a11544c718abb4fcf8");
    expect(computeContractAddress("0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266", 5)).toBe("0x5fc8d32690cc91d4c39d9d3abcbd16989f875707");
  });

  it("ships the real compiled bytecode of the printed source", () => {
    expect(TEACHING_TOKEN_BYTECODE.startsWith("0x6080604052")).toBe(true);
    expect(TEACHING_TOKEN_BYTECODE.length).toBeGreaterThan(10000);
    expect(TEACHING_TOKEN_SOURCE).toContain("contract TeachingToken");
    expect(TEACHING_TOKEN_SOURCE).toContain("function transfer(");
    expect(TEACHING_TOKEN_SOURCE).toContain("NO mint function");
    expect(TEACHING_TOKEN_SOURCE).toContain("SPDX-License-Identifier: MIT");
  });
});

// ----------------------------------------------------------------------
// Simulation mode
// ----------------------------------------------------------------------

describe("coin lab simulation", () => {
  const cfg = { name: "Tutorial Token", symbol: "TUT", supplyWhole: BigInt(1000), decimals: 2 };

  it("mints the whole supply to the deployer, deterministically", () => {
    const a = simulateDeploy(cfg, SIM_ACCOUNT);
    const b = simulateDeploy(cfg, SIM_ACCOUNT);
    expect(a.token.contractAddress).toBe(b.token.contractAddress);
    expect(a.token.balances[SIM_ACCOUNT]).toBe("100000"); // 1000 × 10^2
    expect(a.token.contractAddress).toMatch(/^0x[0-9a-f]{40}$/);
  });

  it("transfers between accounts and refuses overspend", () => {
    const { token } = simulateDeploy(cfg, SIM_ACCOUNT);
    const ok = simulateTransfer(token, SIM_ACCOUNT, SIM_FRIEND, BigInt(25000));
    if ("error" in ok) throw new Error(ok.error);
    expect(ok.token.balances[SIM_ACCOUNT]).toBe("75000");
    expect(ok.token.balances[SIM_FRIEND]).toBe("25000");
    const broke = simulateTransfer(ok.token, SIM_ACCOUNT, SIM_FRIEND, BigInt(999999));
    expect("error" in broke).toBe(true);
  });
});

// ----------------------------------------------------------------------
// Tokenomics — vesting math, hand-checked
// ----------------------------------------------------------------------

describe("tokenomics worksheet", () => {
  const team: AllocationBucket = { id: "t", name: "Team", pct: 20, cliffMonths: 6, vestingMonths: 24 };

  it("holds the cliff, then releases the vested-to-date lump", () => {
    expect(unlockedFraction(team, 0)).toBe(0);
    expect(unlockedFraction(team, 5)).toBe(0);
    expect(unlockedFraction(team, 6)).toBeCloseTo(0.25, 9); // 6/24 at the cliff
    expect(unlockedFraction(team, 12)).toBeCloseTo(0.5, 9);
    expect(unlockedFraction(team, 24)).toBe(1);
    expect(unlockedFraction(team, 60)).toBe(1);
    expect(unlockedFraction({ ...team, cliffMonths: 0, vestingMonths: 0 }, 0)).toBe(1);
  });

  it("analyzes the default launch: 10% liquid at TGE, ~46.7% by month 12", () => {
    const a = analyzeTokenomics(DEFAULT_BUCKETS, 1_000_000_000);
    expect(a.pctOk).toBe(true);
    expect(a.tgeUnlockedPct).toBeCloseTo(10, 6);
    expect(a.month12Pct).toBeCloseTo(46.67, 1);
    expect(a.largestUnlock?.bucketName).toBe("Team");
    expect(a.largestUnlock?.month).toBe(6);
    expect(a.largestUnlock?.pctOfSupply).toBeCloseTo(5, 6);
    expect(a.fullyVestedMonth).toBe(48);
    expect(a.readouts.join(" ")).toContain("already unlocked");
  });

  it("flags buckets that don't add to 100", () => {
    const a = analyzeTokenomics([{ id: "x", name: "Everything", pct: 90, cliffMonths: 0, vestingMonths: 0 }], 1000);
    expect(a.pctOk).toBe(false);
    expect(a.readouts.join(" ")).toContain("90.0%");
  });

  it("builds a timeline that ends fully unlocked", () => {
    const timeline = buildUnlockTimeline(DEFAULT_BUCKETS, 1_000_000_000, 48);
    expect(timeline[0].unlockedPct).toBeCloseTo(10, 6);
    expect(timeline[48].unlockedPct).toBeCloseTo(100, 6);
    expect(timeline[6].unlocked).toBeGreaterThan(timeline[5].unlocked); // the Team cliff step
  });
});
