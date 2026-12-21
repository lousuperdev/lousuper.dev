// Coin Lab + Tokenomics Worksheet logic (Crypto workshop, Addendum 3).
//
// Coin Lab teaches token deployment on public TESTNETS only. Two modes,
// one rule set:
//  - Wallet mode: the visitor's own browser wallet (window.ethereum,
//    EIP-1193) signs everything. Keys never touch this page — they live
//    in the wallet extension, which is the entire point of the design.
//  - Simulation mode: no wallet, pretend transactions, same steps.
// The testnet guardrail is code, not copy: assertTestnetChain refuses
// every chain that isn't on the teaching list, mainnet first of all.
//
// The teaching contract is original code written from the EIP-20 spec
// (source below, compiled with solc 0.8.26 — the bytecode constant is
// that source, compiled; anyone can verify by recompiling).

import { keccak256Hex } from "./crypto";

// ----------------------------------------------------------------------
// Testnets — the whole allowlist. If a chain isn't here, the Lab refuses.
// ----------------------------------------------------------------------

export interface TestnetDef {
  chainId: number;
  chainIdHex: string;
  name: string;
  currency: string;
  explorer: string;
  faucet?: string;
}

export const TESTNETS: TestnetDef[] = [
  {
    chainId: 11155111,
    chainIdHex: "0xaa36a7",
    name: "Sepolia",
    currency: "SepoliaETH",
    explorer: "https://sepolia.etherscan.io",
    faucet: "https://www.alchemy.com/faucets/ethereum-sepolia",
  },
  {
    chainId: 84532,
    chainIdHex: "0x14a34",
    name: "Base Sepolia",
    currency: "SepoliaETH",
    explorer: "https://sepolia.basescan.org",
    faucet: "https://www.alchemy.com/faucets/base-sepolia",
  },
  {
    chainId: 421614,
    chainIdHex: "0x66eee",
    name: "Arbitrum Sepolia",
    currency: "SepoliaETH",
    explorer: "https://sepolia.arbiscan.io",
  },
  {
    chainId: 80002,
    chainIdHex: "0x13882",
    name: "Polygon Amoy",
    currency: "POL",
    explorer: "https://amoy.polygonscan.com",
  },
];

/** Well-known mainnets, named in the refusal so the lesson lands. */
export const MAINNET_NAMES: Record<number, string> = {
  1: "Ethereum mainnet",
  10: "Optimism mainnet",
  56: "BNB Chain mainnet",
  137: "Polygon mainnet",
  8453: "Base mainnet",
  42161: "Arbitrum mainnet",
  43114: "Avalanche mainnet",
};

export function getTestnet(chainId: number): TestnetDef | undefined {
  return TESTNETS.find((t) => t.chainId === chainId);
}

export function isTestnetChain(chainId: number): boolean {
  return getTestnet(chainId) !== undefined;
}

/**
 * The guardrail, as a tested behavior: throws for mainnet chain IDs (and
 * anything else not on the teaching list) with the refusal spelled out.
 */
export function assertTestnetChain(chainId: number): TestnetDef {
  const testnet = getTestnet(chainId);
  if (testnet) return testnet;
  const mainnet = MAINNET_NAMES[chainId];
  if (mainnet) {
    throw new Error(
      `Refused: your wallet is on ${mainnet} (chain ${chainId}). The Coin Lab only ever works on testnets, where coins are worthless by design — that's what makes it safe to learn with real mechanics. Switch your wallet to a testnet and this refusal goes away.`
    );
  }
  throw new Error(
    `Refused: chain ${chainId} isn't one of the Lab's teaching testnets. The Lab works on a short, known list — Sepolia, Base Sepolia, Arbitrum Sepolia, Polygon Amoy — and declines everything else rather than improvising with your wallet.`
  );
}

// ----------------------------------------------------------------------
// The teaching contract: source (shown on the page) + compiled bytecode.
// ----------------------------------------------------------------------

export const TEACHING_TOKEN_SOURCE = "// SPDX-License-Identifier: MIT\npragma solidity ^0.8.20;\n\n/// @title TeachingToken \u2014 a minimal ERC-20 written for the Coin Lab.\n/// @notice Original code written from the EIP-20 specification for teaching.\n/// It implements exactly the standard surface \u2014 balances, allowances,\n/// transfer, approve, transferFrom \u2014 and nothing else. In particular\n/// there is NO mint function and NO owner: the whole supply is created\n/// once, in the constructor, and can never grow. That absence is the\n/// lesson most token pages skip.\ncontract TeachingToken {\n    string public name;\n    string public symbol;\n    uint8 public decimals;\n    uint256 public totalSupply;\n\n    mapping(address => uint256) public balanceOf;\n    mapping(address => mapping(address => uint256)) public allowance;\n\n    event Transfer(address indexed from, address indexed to, uint256 value);\n    event Approval(address indexed owner, address indexed spender, uint256 value);\n\n    constructor(string memory _name, string memory _symbol, uint256 _initialSupply, uint8 _decimals) {\n        name = _name;\n        symbol = _symbol;\n        decimals = _decimals;\n        // The initial mint: the entire supply, to the deployer, once.\n        totalSupply = _initialSupply * 10 ** uint256(_decimals);\n        balanceOf[msg.sender] = totalSupply;\n        emit Transfer(address(0), msg.sender, totalSupply);\n    }\n\n    function transfer(address to, uint256 value) external returns (bool) {\n        _move(msg.sender, to, value);\n        return true;\n    }\n\n    function approve(address spender, uint256 value) external returns (bool) {\n        allowance[msg.sender][spender] = value;\n        emit Approval(msg.sender, spender, value);\n        return true;\n    }\n\n    function transferFrom(address from, address to, uint256 value) external returns (bool) {\n        uint256 allowed = allowance[from][msg.sender];\n        require(allowed >= value, \"allowance too low\");\n        if (allowed != type(uint256).max) {\n            allowance[from][msg.sender] = allowed - value;\n        }\n        _move(from, to, value);\n        return true;\n    }\n\n    function _move(address from, address to, uint256 value) internal {\n        require(to != address(0), \"cannot send to the zero address\");\n        require(balanceOf[from] >= value, \"balance too low\");\n        balanceOf[from] -= value;\n        balanceOf[to] += value;\n        emit Transfer(from, to, value);\n    }\n}\n";

export const TEACHING_TOKEN_BYTECODE = "0x608060405234801561000f575f80fd5b5060405161156e38038061156e833981810160405281019061003191906102f5565b835f908161003f9190610595565b50826001908161004f9190610595565b508060025f6101000a81548160ff021916908360ff1602179055508060ff16600a61007a91906107c0565b82610085919061080a565b60038190555060035460045f3373ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff1681526020019081526020015f20819055503373ffffffffffffffffffffffffffffffffffffffff165f73ffffffffffffffffffffffffffffffffffffffff167fddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef60035460405161012e919061085a565b60405180910390a350505050610873565b5f604051905090565b5f80fd5b5f80fd5b5f80fd5b5f80fd5b5f601f19601f8301169050919050565b7f4e487b71000000000000000000000000000000000000000000000000000000005f52604160045260245ffd5b61019e82610158565b810181811067ffffffffffffffff821117156101bd576101bc610168565b5b80604052505050565b5f6101cf61013f565b90506101db8282610195565b919050565b5f67ffffffffffffffff8211156101fa576101f9610168565b5b61020382610158565b9050602081019050919050565b8281835e5f83830152505050565b5f61023061022b846101e0565b6101c6565b90508281526020810184848401111561024c5761024b610154565b5b610257848285610210565b509392505050565b5f82601f83011261027357610272610150565b5b815161028384826020860161021e565b91505092915050565b5f819050919050565b61029e8161028c565b81146102a8575f80fd5b50565b5f815190506102b981610295565b92915050565b5f60ff82169050919050565b6102d4816102bf565b81146102de575f80fd5b50565b5f815190506102ef816102cb565b92915050565b5f805f806080858703121561030d5761030c610148565b5b5f85015167ffffffffffffffff81111561032a5761032961014c565b5b6103368782880161025f565b945050602085015167ffffffffffffffff8111156103575761035661014c565b5b6103638782880161025f565b9350506040610374878288016102ab565b9250506060610385878288016102e1565b91505092959194509250565b5f81519050919050565b7f4e487b71000000000000000000000000000000000000000000000000000000005f52602260045260245ffd5b5f60028204905060018216806103df57607f821691505b6020821081036103f2576103f161039b565b5b50919050565b5f819050815f5260205f209050919050565b5f6020601f8301049050919050565b5f82821b905092915050565b5f600883026104547fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff82610419565b61045e8683610419565b95508019841693508086168417925050509392505050565b5f819050919050565b5f61049961049461048f8461028c565b610476565b61028c565b9050919050565b5f819050919050565b6104b28361047f565b6104c66104be826104a0565b848454610425565b825550505050565b5f90565b6104da6104ce565b6104e58184846104a9565b505050565b5b81811015610508576104fd5f826104d2565b6001810190506104eb565b5050565b601f82111561054d5761051e816103f8565b6105278461040a565b81016020851015610536578190505b61054a6105428561040a565b8301826104ea565b50505b505050565b5f82821c905092915050565b5f61056d5f1984600802610552565b1980831691505092915050565b5f610585838361055e565b9150826002028217905092915050565b61059e82610391565b67ffffffffffffffff8111156105b7576105b6610168565b5b6105c182546103c8565b6105cc82828561050c565b5f60209050601f8311600181146105fd575f84156105eb578287015190505b6105f5858261057a565b86555061065c565b601f19841661060b866103f8565b5f5b828110156106325784890151825560018201915060208501945060208101905061060d565b8683101561064f578489015161064b601f89168261055e565b8355505b6001600288020188555050505b505050505050565b7f4e487b71000000000000000000000000000000000000000000000000000000005f52601160045260245ffd5b5f8160011c9050919050565b5f808291508390505b60018511156106e6578086048111156106c2576106c1610664565b5b60018516156106d15780820291505b80810290506106df85610691565b94506106a6565b94509492505050565b5f826106fe57600190506107b9565b8161070b575f90506107b9565b8160018114610721576002811461072b5761075a565b60019150506107b9565b60ff84111561073d5761073c610664565b5b8360020a91508482111561075457610753610664565b5b506107b9565b5060208310610133831016604e8410600b841016171561078f5782820a90508381111561078a57610789610664565b5b6107b9565b61079c848484600161069d565b925090508184048111156107b3576107b2610664565b5b81810290505b9392505050565b5f6107ca8261028c565b91506107d58361028c565b92506108027fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff84846106ef565b905092915050565b5f6108148261028c565b915061081f8361028c565b925082820261082d8161028c565b9150828204841483151761084457610843610664565b5b5092915050565b6108548161028c565b82525050565b5f60208201905061086d5f83018461084b565b92915050565b610cee806108805f395ff3fe608060405234801561000f575f80fd5b5060043610610091575f3560e01c8063313ce56711610064578063313ce5671461013157806370a082311461014f57806395d89b411461017f578063a9059cbb1461019d578063dd62ed3e146101cd57610091565b806306fdde0314610095578063095ea7b3146100b357806318160ddd146100e357806323b872dd14610101575b5f80fd5b61009d6101fd565b6040516100aa9190610859565b60405180910390f35b6100cd60048036038101906100c8919061090a565b610288565b6040516100da9190610962565b60405180910390f35b6100eb610375565b6040516100f8919061098a565b60405180910390f35b61011b600480360381019061011691906109a3565b61037b565b6040516101289190610962565b60405180910390f35b610139610502565b6040516101469190610a0e565b60405180910390f35b61016960048036038101906101649190610a27565b610514565b604051610176919061098a565b60405180910390f35b610187610529565b6040516101949190610859565b60405180910390f35b6101b760048036038101906101b2919061090a565b6105b5565b6040516101c49190610962565b60405180910390f35b6101e760048036038101906101e29190610a52565b6105cb565b6040516101f4919061098a565b60405180910390f35b5f805461020990610abd565b80601f016020809104026020016040519081016040528092919081815260200182805461023590610abd565b80156102805780601f1061025757610100808354040283529160200191610280565b820191905f5260205f20905b81548152906001019060200180831161026357829003601f168201915b505050505081565b5f8160055f3373ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff1681526020019081526020015f205f8573ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff1681526020019081526020015f20819055508273ffffffffffffffffffffffffffffffffffffffff163373ffffffffffffffffffffffffffffffffffffffff167f8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b92584604051610363919061098a565b60405180910390a36001905092915050565b60035481565b5f8060055f8673ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff1681526020019081526020015f205f3373ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff1681526020019081526020015f205490508281101561043b576040517f08c379a000000000000000000000000000000000000000000000000000000000815260040161043290610b37565b60405180910390fd5b7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff81146104eb57828161046e9190610b82565b60055f8773ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff1681526020019081526020015f205f3373ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff1681526020019081526020015f20819055505b6104f68585856105eb565b60019150509392505050565b60025f9054906101000a900460ff1681565b6004602052805f5260405f205f915090505481565b6001805461053690610abd565b80601f016020809104026020016040519081016040528092919081815260200182805461056290610abd565b80156105ad5780601f10610584576101008083540402835291602001916105ad565b820191905f5260205f20905b81548152906001019060200180831161059057829003601f168201915b505050505081565b5f6105c13384846105eb565b6001905092915050565b6005602052815f5260405f20602052805f5260405f205f91509150505481565b5f73ffffffffffffffffffffffffffffffffffffffff168273ffffffffffffffffffffffffffffffffffffffff1603610659576040517f08c379a000000000000000000000000000000000000000000000000000000000815260040161065090610bff565b60405180910390fd5b8060045f8573ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff1681526020019081526020015f205410156106d9576040517f08c379a00000000000000000000000000000000000000000000000000000000081526004016106d090610c67565b60405180910390fd5b8060045f8573ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff1681526020019081526020015f205f8282546107259190610b82565b925050819055508060045f8473ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff1681526020019081526020015f205f8282546107789190610c85565b925050819055508173ffffffffffffffffffffffffffffffffffffffff168373ffffffffffffffffffffffffffffffffffffffff167fddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef836040516107dc919061098a565b60405180910390a3505050565b5f81519050919050565b5f82825260208201905092915050565b8281835e5f83830152505050565b5f601f19601f8301169050919050565b5f61082b826107e9565b61083581856107f3565b9350610845818560208601610803565b61084e81610811565b840191505092915050565b5f6020820190508181035f8301526108718184610821565b905092915050565b5f80fd5b5f73ffffffffffffffffffffffffffffffffffffffff82169050919050565b5f6108a68261087d565b9050919050565b6108b68161089c565b81146108c0575f80fd5b50565b5f813590506108d1816108ad565b92915050565b5f819050919050565b6108e9816108d7565b81146108f3575f80fd5b50565b5f81359050610904816108e0565b92915050565b5f80604083850312156109205761091f610879565b5b5f61092d858286016108c3565b925050602061093e858286016108f6565b9150509250929050565b5f8115159050919050565b61095c81610948565b82525050565b5f6020820190506109755f830184610953565b92915050565b610984816108d7565b82525050565b5f60208201905061099d5f83018461097b565b92915050565b5f805f606084860312156109ba576109b9610879565b5b5f6109c7868287016108c3565b93505060206109d8868287016108c3565b92505060406109e9868287016108f6565b9150509250925092565b5f60ff82169050919050565b610a08816109f3565b82525050565b5f602082019050610a215f8301846109ff565b92915050565b5f60208284031215610a3c57610a3b610879565b5b5f610a49848285016108c3565b91505092915050565b5f8060408385031215610a6857610a67610879565b5b5f610a75858286016108c3565b9250506020610a86858286016108c3565b9150509250929050565b7f4e487b71000000000000000000000000000000000000000000000000000000005f52602260045260245ffd5b5f6002820490506001821680610ad457607f821691505b602082108103610ae757610ae6610a90565b5b50919050565b7f616c6c6f77616e636520746f6f206c6f770000000000000000000000000000005f82015250565b5f610b216011836107f3565b9150610b2c82610aed565b602082019050919050565b5f6020820190508181035f830152610b4e81610b15565b9050919050565b7f4e487b71000000000000000000000000000000000000000000000000000000005f52601160045260245ffd5b5f610b8c826108d7565b9150610b97836108d7565b9250828203905081811115610baf57610bae610b55565b5b92915050565b7f63616e6e6f742073656e6420746f20746865207a65726f2061646472657373005f82015250565b5f610be9601f836107f3565b9150610bf482610bb5565b602082019050919050565b5f6020820190508181035f830152610c1681610bdd565b9050919050565b7f62616c616e636520746f6f206c6f7700000000000000000000000000000000005f82015250565b5f610c51600f836107f3565b9150610c5c82610c1d565b602082019050919050565b5f6020820190508181035f830152610c7e81610c45565b9050919050565b5f610c8f826108d7565b9150610c9a836108d7565b9250828201905080821115610cb257610cb1610b55565b5b9291505056fea26469706673582212202b199a70b0ecded80f7a5f01f50eb0a99dd1990d5bb3143254a67743ccc91c8464736f6c634300081a0033";

// ----------------------------------------------------------------------
// ABI encoding — just the pieces the Lab needs, hand-rolled and tested.
// ----------------------------------------------------------------------

export function padUint256(value: bigint): string {
  if (value < BigInt(0)) throw new Error("uint256 can't be negative.");
  const hex = value.toString(16);
  if (hex.length > 64) throw new Error("uint256 overflow.");
  return hex.padStart(64, "0");
}

export function padAddress(address: string): string {
  const clean = address.trim().toLowerCase().replace(/^0x/, "");
  if (!/^[0-9a-f]{40}$/.test(clean)) throw new Error("That isn't a 20-byte Ethereum address.");
  return clean.padStart(64, "0");
}

function encodeStringTail(value: string): string {
  const bytes = new TextEncoder().encode(value);
  const padded = new Uint8Array(Math.ceil(bytes.length / 32) * 32);
  padded.set(bytes);
  const dataHex = [...padded].map((b) => b.toString(16).padStart(2, "0")).join("");
  return padUint256(BigInt(bytes.length)) + dataHex;
}

/** Constructor(string name, string symbol, uint256 supplyWhole, uint8 decimals) — returns hex without 0x. */
export function encodeConstructorArgs(name: string, symbol: string, supplyWhole: bigint, decimals: number): string {
  const nameTail = encodeStringTail(name);
  const symbolTail = encodeStringTail(symbol);
  const headSize = 4 * 32;
  const nameOffset = headSize;
  const symbolOffset = headSize + nameTail.length / 2;
  return (
    padUint256(BigInt(nameOffset)) +
    padUint256(BigInt(symbolOffset)) +
    padUint256(supplyWhole) +
    padUint256(BigInt(decimals)) +
    nameTail +
    symbolTail
  );
}

/** transfer(address,uint256) calldata, with the 0x and selector. */
export function encodeTransfer(to: string, amountRaw: bigint): string {
  return "0xa9059cbb" + padAddress(to) + padUint256(amountRaw);
}

/** balanceOf(address) calldata, with the 0x and selector. */
export function encodeBalanceOf(address: string): string {
  return "0x70a08231" + padAddress(address);
}

export function parseUint256(hex: string): bigint {
  const clean = hex.trim().replace(/^0x/, "");
  if (!clean) return BigInt(0);
  return BigInt("0x" + clean);
}

/** Whole tokens → raw units, at the token's decimals. */
export function toRawUnits(whole: string, decimals: number): bigint {
  const [intPart, fracPart = ""] = whole.trim().split(".");
  const frac = (fracPart + "0".repeat(decimals)).slice(0, decimals);
  const digits = (intPart === "" ? "0" : intPart) + frac;
  return BigInt(digits === "" ? "0" : digits);
}

/** Raw units → a human string, trailing zeros trimmed. */
export function fromRawUnits(raw: bigint, decimals: number): string {
  const s = raw.toString().padStart(decimals + 1, "0");
  const intPart = s.slice(0, s.length - decimals) || "0";
  const fracPart = decimals === 0 ? "" : s.slice(s.length - decimals).replace(/0+$/, "");
  return fracPart ? `${intPart}.${fracPart}` : intPart;
}

/**
 * A freshly deployed contract's address is determined by the deployer and
 * their nonce: keccak256(rlp([sender, nonce]))[12:]. Computed locally so
 * the Lab can show the address the moment the deploy transaction exists.
 */
export function computeContractAddress(sender: string, nonce: number): string {
  const senderBytes = new Uint8Array(20);
  const clean = sender.trim().toLowerCase().replace(/^0x/, "");
  for (let i = 0; i < 20; i++) senderBytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  // RLP: address = 0x94 + 20 bytes. Nonce: 0 → 0x80; <128 → itself; else 0x80+len + bytes.
  let nonceBytes: number[];
  if (nonce === 0) nonceBytes = [0x80];
  else if (nonce < 128) nonceBytes = [nonce];
  else {
    const hex = nonce.toString(16);
    const padded = hex.length % 2 ? "0" + hex : hex;
    const bytes: number[] = [];
    for (let i = 0; i < padded.length; i += 2) bytes.push(parseInt(padded.slice(i, i + 2), 16));
    nonceBytes = [0x80 + bytes.length, ...bytes];
  }
  const payload = [0x94, ...senderBytes, ...nonceBytes];
  const listHeader = payload.length < 56 ? [0xc0 + payload.length] : [0xf7 + 1, payload.length];
  const rlp = new Uint8Array([...listHeader, ...payload]);
  const hash = keccak256Hex(rlp);
  return "0x" + hash.slice(-40);
}

// ----------------------------------------------------------------------
// Wallet mode — a thin, typed EIP-1193 wrapper. The wallet signs; this
// page only ever *asks*. Nothing here can see a key, by construction.
// ----------------------------------------------------------------------

export interface EthereumProvider {
  request(args: { method: string; params?: unknown }): Promise<unknown>;
}

export function getInjectedProvider(): EthereumProvider | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { ethereum?: EthereumProvider };
  return w.ethereum ?? null;
}

export async function connectWallet(provider: EthereumProvider): Promise<{ account: string; chainId: number }> {
  const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
  if (!accounts || accounts.length === 0) throw new Error("The wallet didn't share an account — connect one in the wallet first.");
  const chainHex = (await provider.request({ method: "eth_chainId" })) as string;
  return { account: accounts[0], chainId: parseInt(chainHex, 16) };
}

export async function currentChainId(provider: EthereumProvider): Promise<number> {
  const chainHex = (await provider.request({ method: "eth_chainId" })) as string;
  return parseInt(chainHex, 16);
}

/** Switch the wallet to a teaching testnet — after the guardrail approves it. */
export async function switchToTestnet(provider: EthereumProvider, chainId: number): Promise<void> {
  const testnet = assertTestnetChain(chainId); // refuses before the wallet is ever asked
  await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: testnet.chainIdHex }] });
}

export interface TokenConfig {
  name: string;
  symbol: string;
  supplyWhole: bigint;
  decimals: number;
}

export function buildDeployData(config: TokenConfig): string {
  return TEACHING_TOKEN_BYTECODE + encodeConstructorArgs(config.name, config.symbol, config.supplyWhole, config.decimals);
}

export async function deployWithWallet(
  provider: EthereumProvider,
  account: string,
  chainId: number,
  config: TokenConfig
): Promise<{ txHash: string; contractAddress: string }> {
  assertTestnetChain(chainId); // the guardrail runs again at the moment of signing
  const nonceHex = (await provider.request({ method: "eth_getTransactionCount", params: [account, "latest"] })) as string;
  const contractAddress = computeContractAddress(account, parseInt(nonceHex, 16));
  const txHash = (await provider.request({
    method: "eth_sendTransaction",
    params: [{ from: account, data: buildDeployData(config) }],
  })) as string;
  return { txHash, contractAddress };
}

export async function transferWithWallet(
  provider: EthereumProvider,
  account: string,
  chainId: number,
  tokenAddress: string,
  to: string,
  amountRaw: bigint
): Promise<string> {
  assertTestnetChain(chainId);
  return (await provider.request({
    method: "eth_sendTransaction",
    params: [{ from: account, to: tokenAddress, data: encodeTransfer(to, amountRaw) }],
  })) as string;
}

export async function readBalance(provider: EthereumProvider, tokenAddress: string, account: string): Promise<bigint> {
  const result = (await provider.request({
    method: "eth_call",
    params: [{ to: tokenAddress, data: encodeBalanceOf(account) }, "latest"],
  })) as string;
  return parseUint256(result);
}

// ----------------------------------------------------------------------
// Simulation mode — pretend transactions, deterministic fake hashes,
// labeled as simulation everywhere it surfaces.
// ----------------------------------------------------------------------

export const SIM_ACCOUNT = "you (simulated)";
export const SIM_FRIEND = "a friend (simulated)";

export interface SimToken {
  contractAddress: string;
  name: string;
  symbol: string;
  decimals: number;
  totalSupplyRaw: string;
  balances: Record<string, string>;
  txCount: number;
}

function fakeHash(seed: string): string {
  return "0x" + keccak256Hex(new TextEncoder().encode(`coinlab-sim:${seed}`));
}

export function simulateDeploy(config: TokenConfig, deployer: string): { token: SimToken; txHash: string } {
  const seed = `${deployer}:${config.name}:${config.symbol}:${config.supplyWhole}:${config.decimals}`;
  const contractAddress = "0x" + fakeHash(seed).slice(-40);
  const totalSupplyRaw = config.supplyWhole * BigInt(10) ** BigInt(config.decimals);
  const token: SimToken = {
    contractAddress,
    name: config.name,
    symbol: config.symbol,
    decimals: config.decimals,
    totalSupplyRaw: totalSupplyRaw.toString(),
    balances: { [deployer]: totalSupplyRaw.toString() },
    txCount: 1,
  };
  return { token, txHash: fakeHash(seed + ":deploy") };
}

export function simulateTransfer(token: SimToken, from: string, to: string, amountRaw: bigint): { token: SimToken; txHash: string } | { error: string } {
  const fromBalance = BigInt(token.balances[from] ?? "0");
  if (amountRaw <= BigInt(0)) return { error: "Enter an amount above zero." };
  if (amountRaw > fromBalance) return { error: "That is more than the sending account holds — the contract would refuse this too." };
  const toBalance = BigInt(token.balances[to] ?? "0");
  const next: SimToken = {
    ...token,
    balances: {
      ...token.balances,
      [from]: (fromBalance - amountRaw).toString(),
      [to]: (toBalance + amountRaw).toString(),
    },
    txCount: token.txCount + 1,
  };
  return { token: next, txHash: fakeHash(`${token.contractAddress}:${token.txCount}:${to}:${amountRaw}`) };
}

// ----------------------------------------------------------------------
// Tokenomics Worksheet — allocation + vesting math, and the plain-English
// "who can dump when" readout. The Vesting Calculator lives here too:
// the per-bucket unlock query below IS the vesting calculator, folded in
// rather than duplicated as a second tool.
// ----------------------------------------------------------------------

export interface AllocationBucket {
  id: string;
  name: string;
  /** Percent of total supply. All buckets should add to 100. */
  pct: number;
  /** Months before any of this bucket unlocks. */
  cliffMonths: number;
  /** Total schedule length from launch, cliff included. 0 = fully unlocked at launch. */
  vestingMonths: number;
}

export const DEFAULT_BUCKETS: AllocationBucket[] = [
  { id: "team", name: "Team", pct: 20, cliffMonths: 6, vestingMonths: 24 },
  { id: "investors", name: "Investors", pct: 15, cliffMonths: 3, vestingMonths: 18 },
  { id: "liquidity", name: "Liquidity", pct: 10, cliffMonths: 0, vestingMonths: 0 },
  { id: "community", name: "Community rewards", pct: 35, cliffMonths: 0, vestingMonths: 36 },
  { id: "treasury", name: "Treasury", pct: 20, cliffMonths: 0, vestingMonths: 48 },
];

/**
 * Fraction of a bucket unlocked at a month. The standard reading: nothing
 * before the cliff; at the cliff, everything vested to date (cliff months
 * included) releases at once; then linear until the schedule ends.
 */
export function unlockedFraction(bucket: AllocationBucket, month: number): number {
  if (bucket.vestingMonths <= 0) return 1;
  if (month < bucket.cliffMonths) return 0;
  if (month >= bucket.vestingMonths) return 1;
  return month / bucket.vestingMonths;
}

export function bucketTokens(bucket: AllocationBucket, totalSupply: number): number {
  return (totalSupply * bucket.pct) / 100;
}

export function unlockedTokens(bucket: AllocationBucket, totalSupply: number, month: number): number {
  return bucketTokens(bucket, totalSupply) * unlockedFraction(bucket, month);
}

export interface TimelinePoint {
  month: number;
  /** Cumulative unlocked tokens across all buckets. */
  unlocked: number;
  unlockedPct: number;
  /** Per-bucket cumulative unlocked tokens, same order as input. */
  perBucket: number[];
}

export function buildUnlockTimeline(buckets: AllocationBucket[], totalSupply: number, months: number): TimelinePoint[] {
  const points: TimelinePoint[] = [];
  for (let m = 0; m <= months; m++) {
    const perBucket = buckets.map((b) => unlockedTokens(b, totalSupply, m));
    const unlocked = perBucket.reduce((a, v) => a + v, 0);
    points.push({ month: m, unlocked, unlockedPct: totalSupply > 0 ? (unlocked / totalSupply) * 100 : 0, perBucket });
  }
  return points;
}

export interface TokenomicsAnalysis {
  pctSum: number;
  pctOk: boolean;
  /** Percent of total supply unlocked at launch. */
  tgeUnlockedPct: number;
  /** Percent unlocked by month 12. */
  month12Pct: number;
  /** The biggest single-month release event across all buckets. */
  largestUnlock: { month: number; bucketName: string; pctOfSupply: number } | null;
  /** First month at which everything is unlocked (null if beyond the horizon). */
  fullyVestedMonth: number | null;
  readouts: string[];
}

const HORIZON = 120;

export function analyzeTokenomics(buckets: AllocationBucket[], totalSupply: number): TokenomicsAnalysis {
  const pctSum = buckets.reduce((a, b) => a + b.pct, 0);
  const pctOf = (tokens: number) => (totalSupply > 0 ? (tokens / totalSupply) * 100 : 0);
  const tgeUnlockedPct = pctOf(buckets.reduce((a, b) => a + unlockedTokens(b, totalSupply, 0), 0));
  const month12Pct = pctOf(buckets.reduce((a, b) => a + unlockedTokens(b, totalSupply, 12), 0));

  let largestUnlock: TokenomicsAnalysis["largestUnlock"] = null;
  for (const b of buckets) {
    for (let m = 1; m <= HORIZON; m++) {
      const delta = unlockedTokens(b, totalSupply, m) - unlockedTokens(b, totalSupply, m - 1);
      const pct = pctOf(delta);
      if (delta > 0 && (!largestUnlock || pct > largestUnlock.pctOfSupply)) {
        largestUnlock = { month: m, bucketName: b.name, pctOfSupply: pct };
      }
    }
  }

  let fullyVestedMonth: number | null = null;
  for (let m = 0; m <= HORIZON; m++) {
    if (buckets.every((b) => unlockedFraction(b, m) >= 1)) {
      fullyVestedMonth = m;
      break;
    }
  }

  const readouts: string[] = [];
  readouts.push(
    `At launch, ${tgeUnlockedPct.toFixed(1)}% of the supply is already unlocked. That unlocked slice is the real float — the part that can actually be sold on day one, whatever the headline supply says.`
  );
  readouts.push(`By month 12, ${month12Pct.toFixed(1)}% of all tokens are unlocked and sellable.`);
  if (largestUnlock) {
    readouts.push(
      `The biggest single release lands in month ${largestUnlock.month}, when ${largestUnlock.bucketName} unlocks ${largestUnlock.pctOfSupply.toFixed(1)}% of the entire supply in one step. Unlock cliffs like that are the dates sellers circle.`
    );
  }
  for (const b of buckets) {
    if (b.vestingMonths > 0 && b.cliffMonths === 0) {
      readouts.push(`${b.name} (${b.pct}% of supply) has no cliff — it starts unlocking immediately and finishes in month ${b.vestingMonths}.`);
    }
    if (b.vestingMonths <= 0 && b.pct >= 20) {
      readouts.push(
        `${b.name} holds ${b.pct}% of the supply and is fully liquid at launch — no cliff, no vesting. Whoever controls those keys can sell all of it on day one. That is not an accusation; it is arithmetic.`
      );
    }
  }
  if (fullyVestedMonth !== null) {
    readouts.push(`Everything is fully vested by month ${fullyVestedMonth}. After that date the unlock calendar stops mattering — supply in private hands is simply supply.`);
  }
  if (!pctOk(pctSum)) {
    readouts.push(`Heads up: the buckets add to ${pctSum.toFixed(1)}%, not 100%. The chart still shows the shape, but a real tokenomics page with that error would be telling you something about its authors.`);
  }
  return { pctSum, pctOk: pctOk(pctSum), tgeUnlockedPct, month12Pct, largestUnlock, fullyVestedMonth, readouts };
}

function pctOk(sum: number): boolean {
  return Math.abs(sum - 100) < 0.001;
}
