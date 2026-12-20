// IPv4 subnet math.

export function ipToInt(ip: string): number | null {
  const parts = ip.trim().split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const v = +p;
    if (v < 0 || v > 255) return null;
    n = n * 256 + v;
  }
  return n >>> 0;
}

export function intToIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
}

export function cidrToMask(cidr: number): string {
  if (cidr < 0 || cidr > 32) return "";
  const mask = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
  return intToIp(mask);
}

export function maskToCidr(mask: string): number | null {
  const n = ipToInt(mask);
  if (n === null) return null;
  let count = 0;
  let seenZero = false;
  for (let i = 31; i >= 0; i--) {
    const bit = (n >>> i) & 1;
    if (bit === 1) {
      if (seenZero) return null; // non-contiguous mask
      count++;
    } else seenZero = true;
  }
  return count;
}

export interface SubnetInfo {
  ip: string;
  cidr: number;
  netmask: string;
  wildcardMask: string;
  networkAddress: string;
  broadcastAddress: string;
  firstHost: string;
  lastHost: string;
  totalHosts: number;
  usableHosts: number;
  ipClass: string;
  isPrivate: boolean;
  binaryMask: string;
}

function ipClass(firstOctet: number): string {
  if (firstOctet < 128) return "A";
  if (firstOctet < 192) return "B";
  if (firstOctet < 224) return "C";
  if (firstOctet < 240) return "D (multicast)";
  return "E (experimental)";
}

export function calculateSubnet(ip: string, cidr: number): SubnetInfo | null {
  const ipInt = ipToInt(ip);
  if (ipInt === null || cidr < 0 || cidr > 32) return null;
  const mask = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
  const wildcard = ~mask >>> 0;
  const network = (ipInt & mask) >>> 0;
  const broadcast = (network | wildcard) >>> 0;
  const total = Math.pow(2, 32 - cidr);
  const firstOctet = (ipInt >>> 24) & 255;
  const isPrivate =
    firstOctet === 10 ||
    (firstOctet === 172 && ((ipInt >>> 16) & 255) >= 16 && ((ipInt >>> 16) & 255) <= 31) ||
    (firstOctet === 192 && ((ipInt >>> 16) & 255) === 168) ||
    firstOctet === 127;
  const binaryMask = mask
    .toString(2)
    .padStart(32, "0")
    .replace(/(.{8})(?=.)/g, "$1.");
  return {
    ip,
    cidr,
    netmask: intToIp(mask),
    wildcardMask: intToIp(wildcard),
    networkAddress: intToIp(network),
    broadcastAddress: intToIp(broadcast),
    firstHost: cidr >= 31 ? intToIp(network) : intToIp(network + 1),
    lastHost: cidr >= 31 ? intToIp(broadcast) : intToIp(broadcast - 1),
    totalHosts: total,
    usableHosts: cidr >= 31 ? total : Math.max(total - 2, 0),
    ipClass: ipClass(firstOctet),
    isPrivate,
    binaryMask,
  };
}

export function parseCidrNotation(input: string): { ip: string; cidr: number } | null {
  const m = input.trim().match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/);
  if (!m) return null;
  const cidr = +m[2];
  if (cidr < 0 || cidr > 32 || ipToInt(m[1]) === null) return null;
  return { ip: m[1], cidr };
}
