// X.509 certificate inspector — an original, compact ASN.1 DER reader that
// walks a pasted PEM certificate and reports what a professional checks
// first: who it names, who issued it, when it lives and dies, what key it
// carries, and which names it covers. Parsing happens entirely locally;
// the certificate is public data by design, and it still never leaves the
// visitor's browser.

// ------------------------------------------------------------- DER core ----

export class DerReader {
  private pos = 0;
  constructor(private buf: Uint8Array, private end: number = buf.length) {}

  get done(): boolean {
    return this.pos >= this.end;
  }

  /** Read one TLV; returns tag byte and a reader over the value bytes. */
  readTlv(): { tag: number; value: DerReader; rawStart: number; rawEnd: number } {
    const rawStart = this.pos;
    if (this.pos >= this.end) throw new Error("Truncated certificate — a field ends mid-air.");
    const tag = this.buf[this.pos++];
    if ((tag & 0x1f) === 0x1f) throw new Error("Multi-byte tags are not expected in a certificate.");
    if (this.pos >= this.end) throw new Error("Truncated certificate — a length is missing.");
    let len = this.buf[this.pos++];
    if (len & 0x80) {
      const nBytes = len & 0x7f;
      if (nBytes === 0 || nBytes > 4) throw new Error("A length field is implausible — this is not a well-formed certificate.");
      len = 0;
      for (let i = 0; i < nBytes; i++) {
        if (this.pos >= this.end) throw new Error("Truncated certificate — a length runs past the end.");
        len = len * 256 + this.buf[this.pos++];
      }
    }
    if (this.pos + len > this.end) throw new Error("Truncated certificate — a value runs past the end.");
    const value = new DerReader(this.buf.subarray(this.pos, this.pos + len), len);
    this.pos += len;
    return { tag, value, rawStart, rawEnd: this.pos };
  }

  bytes(): Uint8Array {
    return this.buf.subarray(0, this.end);
  }

  readIntegerHex(): string {
    const { value } = this.readTlvExpect(0x02);
    let b = value.bytes();
    if (b.length > 1 && b[0] === 0) b = b.subarray(1); // sign padding
    return [...b].map((x) => x.toString(16).padStart(2, "0")).join("") || "0";
  }

  readTlvExpect(tag: number): { value: DerReader } {
    const tlv = this.readTlv();
    if (tlv.tag !== tag) {
      throw new Error(`Unexpected structure in the certificate (wanted tag 0x${tag.toString(16)}, found 0x${tlv.tag.toString(16)}).`);
    }
    return tlv;
  }

  readOid(): string {
    const { value } = this.readTlvExpect(0x06);
    const b = value.bytes();
    if (b.length === 0) return "";
    const parts = [Math.floor(b[0] / 40), b[0] % 40];
    let acc = 0;
    for (let i = 1; i < b.length; i++) {
      acc = acc * 128 + (b[i] & 0x7f);
      if ((b[i] & 0x80) === 0) { parts.push(acc); acc = 0; }
    }
    return parts.join(".");
  }

  readString(): string {
    const tlv = this.readTlv();
    const b = tlv.value.bytes();
    switch (tlv.tag) {
      case 0x0c: return new TextDecoder("utf-8").decode(b); // UTF8String
      case 0x13: case 0x16: case 0x14: case 0x1a: case 0x1b: // Printable/IA5/Teletex(approx)/Visible/General
        return [...b].map((c) => String.fromCharCode(c)).join("");
      case 0x1e: { // BMPString (UTF-16BE)
        let s = "";
        for (let i = 0; i + 1 < b.length; i += 2) s += String.fromCharCode(b[i] * 256 + b[i + 1]);
        return s;
      }
      default:
        return [...b].map((c) => String.fromCharCode(c)).join("");
    }
  }

  readTime(): Date {
    const tlv = this.readTlv();
    const s = [...tlv.value.bytes()].map((c) => String.fromCharCode(c)).join("");
    if (tlv.tag === 0x17) { // UTCTime YYMMDDHHMMSSZ
      const yy = Number(s.slice(0, 2));
      const year = yy < 50 ? 2000 + yy : 1900 + yy;
      return new Date(Date.UTC(year, Number(s.slice(2, 4)) - 1, Number(s.slice(4, 6)), Number(s.slice(6, 8)), Number(s.slice(8, 10)), Number(s.slice(10, 12))));
    }
    // GeneralizedTime YYYYMMDDHHMMSSZ
    return new Date(Date.UTC(Number(s.slice(0, 4)), Number(s.slice(4, 6)) - 1, Number(s.slice(6, 8)), Number(s.slice(8, 10)), Number(s.slice(10, 12)), Number(s.slice(12, 14))));
  }

  /** BIT STRING: first value byte is the unused-bit count. */
  readBitStringBytes(): Uint8Array {
    const { value } = this.readTlvExpect(0x03);
    const b = value.bytes();
    return b.subarray(1);
  }
}

// ------------------------------------------------------------ OID names ----

const ATTR_NAMES: Record<string, string> = {
  "2.5.4.3": "CN", "2.5.4.10": "O", "2.5.4.11": "OU", "2.5.4.6": "C",
  "2.5.4.8": "ST", "2.5.4.7": "L", "2.5.4.5": "Serial", "2.5.4.4": "GN",
  "2.5.4.42": "GivenName", "2.5.4.97": "OrgID",
  "1.2.840.113549.1.9.1": "Email",
  "0.9.2342.19200300.100.1.25": "DC", "0.9.2342.19200300.100.1.1": "UID",
};

const SIG_ALGS: Record<string, string> = {
  "1.2.840.113549.1.1.4": "MD5 with RSA (obsolete — reject)",
  "1.2.840.113549.1.1.5": "SHA-1 with RSA (deprecated)",
  "1.2.840.113549.1.1.11": "SHA-256 with RSA",
  "1.2.840.113549.1.1.12": "SHA-384 with RSA",
  "1.2.840.113549.1.1.13": "SHA-512 with RSA",
  "1.2.840.113549.1.1.10": "RSA-PSS",
  "1.2.840.10045.4.1": "ECDSA with SHA-1 (deprecated)",
  "1.2.840.10045.4.3.2": "ECDSA with SHA-256",
  "1.2.840.10045.4.3.3": "ECDSA with SHA-384",
  "1.2.840.10045.4.3.4": "ECDSA with SHA-512",
  "1.3.101.112": "Ed25519",
  "1.3.101.113": "Ed448",
};

const KEY_ALGS: Record<string, string> = {
  "1.2.840.113549.1.1.1": "RSA",
  "1.2.840.10045.2.1": "EC (elliptic curve)",
  "1.3.101.112": "Ed25519",
  "1.3.101.113": "Ed448",
};

const CURVES: Record<string, string> = {
  "1.2.840.10045.3.1.7": "P-256",
  "1.3.132.0.34": "P-384",
  "1.3.132.0.35": "P-521",
};

function readName(reader: DerReader): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  const seq = reader.readTlvExpect(0x30).value;
  while (!seq.done) {
    const set = seq.readTlvExpect(0x31).value;
    while (!set.done) {
      const pair = set.readTlvExpect(0x30).value;
      const oid = pair.readOid();
      const value = pair.readString();
      out.push({ label: ATTR_NAMES[oid] ?? oid, value });
    }
  }
  return out;
}

function nameToString(name: { label: string; value: string }[]): string {
  return name.map((p) => `${p.label}=${p.value}`).join(", ");
}

// ------------------------------------------------------------- The cert ----

export interface CertInfo {
  subject: { label: string; value: string }[];
  subjectString: string;
  issuer: { label: string; value: string }[];
  issuerString: string;
  selfSigned: boolean;
  serialHex: string;
  notBefore: Date;
  notAfter: Date;
  daysRemaining: number;
  signatureAlgorithm: string;
  keyAlgorithm: string;
  keyDetail: string;
  sans: string[];
  isCA: boolean | null;
  keyUsage: string[];
  der: Uint8Array;
}

export function pemToDer(pem: string): Uint8Array {
  const m = /-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/.exec(pem);
  const b64 = (m ? m[1] : pem).replace(/[^A-Za-z0-9+/=]/g, "");
  if (b64.length < 40) throw new Error("No certificate was found in that text — paste the full PEM block, -----BEGIN CERTIFICATE----- and all.");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const KEY_USAGE_BITS = [
  "digitalSignature", "nonRepudiation", "keyEncipherment", "dataEncipherment",
  "keyAgreement", "keyCertSign", "cRLSign", "encipherOnly", "decipherOnly",
];

export function parseCertificate(pem: string, now: Date = new Date()): CertInfo {
  const der = pemToDer(pem);
  const top = new DerReader(der);
  const certSeq = top.readTlvExpect(0x30).value;
  const tbs = certSeq.readTlvExpect(0x30).value;

  // [0] explicit version (optional)
  let serialHex: string;
  const first = tbs.readTlv();
  if (first.tag === 0xa0) {
    serialHex = tbs.readIntegerHex();
  } else {
    // No version field: the TLV we just read IS the serial.
    let b = first.value.bytes();
    if (b.length > 1 && b[0] === 0) b = b.subarray(1);
    serialHex = [...b].map((x) => x.toString(16).padStart(2, "0")).join("") || "0";
  }
  // signature algorithm (inside TBS) — read OID, skip params
  const sigAlgSeq = tbs.readTlvExpect(0x30).value;
  const sigOid = sigAlgSeq.readOid();
  const issuer = readName(tbs);
  const validity = tbs.readTlvExpect(0x30).value;
  const notBefore = validity.readTime();
  const notAfter = validity.readTime();
  const subject = readName(tbs);

  // SubjectPublicKeyInfo
  const spki = tbs.readTlvExpect(0x30).value;
  const algSeq = spki.readTlvExpect(0x30).value;
  const keyOid = algSeq.readOid();
  let keyDetail = "";
  if (keyOid === "1.2.840.10045.2.1" && !algSeq.done) {
    const curveOid = algSeq.readOid();
    keyDetail = CURVES[curveOid] ?? curveOid;
  }
  const keyBits = spki.readBitStringBytes();
  if (keyOid === "1.2.840.113549.1.1.1") {
    try {
      const rsaSeq = new DerReader(keyBits).readTlvExpect(0x30).value;
      let mod = rsaSeq.readTlvExpect(0x02).value.bytes();
      if (mod.length > 1 && mod[0] === 0) mod = mod.subarray(1);
      // Precise bit length: full bytes below the leading byte, plus the
      // position of the leading byte's highest set bit.
      const lead = mod[0];
      const precise = (mod.length - 1) * 8 + (lead === 0 ? 0 : 8 - (Math.clz32(lead) - 24));
      keyDetail = `${precise}-bit modulus`;
    } catch {
      keyDetail = "RSA (modulus unreadable)";
    }
  }

  // Optional fields: [1]/[2] unique ids, [3] extensions
  const sans: string[] = [];
  let isCA: boolean | null = null;
  let keyUsage: string[] = [];
  while (!tbs.done) {
    const tlv = tbs.readTlv();
    if (tlv.tag !== 0xa3) continue;
    const extSeq = tlv.value.readTlvExpect(0x30).value;
    while (!extSeq.done) {
      const ext = extSeq.readTlvExpect(0x30).value;
      const extOid = ext.readOid();
      let valTlv = ext.readTlv();
      if (valTlv.tag === 0x01) valTlv = ext.readTlv(); // critical boolean
      const valBytes = valTlv.value.bytes();
      try {
        if (extOid === "2.5.29.17") { // SubjectAltName
          const sanSeq = new DerReader(valBytes).readTlvExpect(0x30).value;
          while (!sanSeq.done) {
            const nameTlv = sanSeq.readTlv();
            const nb = nameTlv.value.bytes();
            if (nameTlv.tag === 0x82) sans.push([...nb].map((c) => String.fromCharCode(c)).join(""));
            else if (nameTlv.tag === 0x87 && nb.length === 4) sans.push([...nb].join("."));
            else if (nameTlv.tag === 0x87 && nb.length === 16) {
              const parts: string[] = [];
              for (let i = 0; i < 16; i += 2) parts.push((nb[i] * 256 + nb[i + 1]).toString(16));
              sans.push(parts.join(":"));
            } else if (nameTlv.tag === 0x86) sans.push([...nb].map((c) => String.fromCharCode(c)).join(""));
          }
        } else if (extOid === "2.5.29.19") { // BasicConstraints
          const bc = new DerReader(valBytes).readTlvExpect(0x30).value;
          isCA = false;
          if (!bc.done) {
            const firstBc = bc.readTlv();
            if (firstBc.tag === 0x01) isCA = firstBc.value.bytes()[0] !== 0;
          }
        } else if (extOid === "2.5.29.15") { // KeyUsage
          const kuReader = new DerReader(valBytes);
          const bits = kuReader.readBitStringBytes();
          keyUsage = KEY_USAGE_BITS.filter((_, i) => {
            const byte = bits[Math.floor(i / 8)];
            return byte !== undefined && (byte & (0x80 >> (i % 8))) !== 0;
          });
        }
      } catch {
        // A malformed extension shouldn't sink the whole read.
      }
    }
  }

  const subjectString = nameToString(subject);
  const issuerString = nameToString(issuer);
  return {
    subject, subjectString,
    issuer, issuerString,
    selfSigned: subjectString === issuerString,
    serialHex,
    notBefore, notAfter,
    daysRemaining: Math.floor((notAfter.getTime() - now.getTime()) / 86400000),
    signatureAlgorithm: SIG_ALGS[sigOid] ?? sigOid,
    keyAlgorithm: KEY_ALGS[keyOid] ?? keyOid,
    keyDetail,
    sans,
    isCA,
    keyUsage,
    der,
  };
}

export function certFindings(cert: CertInfo): { severity: "good" | "warn" | "bad"; title: string; detail: string }[] {
  const out: { severity: "good" | "warn" | "bad"; title: string; detail: string }[] = [];
  if (cert.daysRemaining < 0) {
    out.push({ severity: "bad", title: "Expired", detail: `This certificate expired ${Math.abs(cert.daysRemaining)} day(s) ago. Browsers refuse it; anything still presenting it is broken or abandoned.` });
  } else if (cert.daysRemaining <= 30) {
    out.push({ severity: "warn", title: `Expires in ${cert.daysRemaining} day(s)`, detail: "Inside the final month. If renewal is automated, verify the automation — most certificate outages are a renewal that silently stopped." });
  } else {
    out.push({ severity: "good", title: `${cert.daysRemaining} days of validity left`, detail: "Comfortably inside its window." });
  }
  if (cert.selfSigned) {
    out.push({ severity: "warn", title: "Self-signed (issuer = subject)", detail: "The certificate vouches for itself, so no browser trusts it by default. Fine for internal rigs and development; on anything public it should be replaced by a CA-issued cert (Let's Encrypt is free)." });
  }
  if (cert.signatureAlgorithm.includes("SHA-1") || cert.signatureAlgorithm.includes("MD5")) {
    out.push({ severity: "bad", title: `Signed with ${cert.signatureAlgorithm}`, detail: "That signature algorithm is broken for collision resistance and is rejected by modern browsers and auditors." });
  }
  if (cert.keyAlgorithm === "RSA" && cert.keyDetail) {
    const bits = parseInt(cert.keyDetail, 10);
    if (!Number.isNaN(bits) && bits < 2048) {
      out.push({ severity: "bad", title: `RSA key is only ${bits} bits`, detail: "Below the 2048-bit floor every current standard sets. This key should be retired." });
    }
  }
  if (cert.sans.length === 0) {
    out.push({ severity: "warn", title: "No Subject Alternative Names", detail: "Modern browsers ignore the CN field for hostname matching — a certificate without SANs does not validly cover any hostname today." });
  }
  if (out.length === 1 && out[0].severity === "good") {
    out.push({ severity: "good", title: "Nothing else to flag", detail: "Issuer, signature, key, and name coverage all read clean." });
  }
  return out;
}
