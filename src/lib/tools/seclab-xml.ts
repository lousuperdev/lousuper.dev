// A small, purpose-built XML reader — just enough of the spec to walk the
// well-formed documents scanners emit (elements, attributes, text, comments,
// CDATA, self-closing tags). Original code; not a general-purpose XML library
// and honest about it: malformed input raises a plain-English error.

export interface XmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&amp;/g, "&");
}

export function parseXml(xml: string): XmlNode {
  let i = 0;
  const n = xml.length;
  const stack: XmlNode[] = [];
  let root: XmlNode | null = null;

  function fail(msg: string): never {
    throw new Error(`That file doesn't parse as XML — ${msg}. If it came straight from the scanner, re-export it and try again.`);
  }

  while (i < n) {
    const lt = xml.indexOf("<", i);
    if (lt === -1) {
      if (stack.length) stack[stack.length - 1].text += decodeEntities(xml.slice(i));
      break;
    }
    if (lt > i && stack.length) stack[stack.length - 1].text += decodeEntities(xml.slice(i, lt));
    i = lt;
    if (xml.startsWith("<!--", i)) {
      const end = xml.indexOf("-->", i + 4);
      if (end === -1) fail("an unterminated comment");
      i = end + 3;
    } else if (xml.startsWith("<![CDATA[", i)) {
      const end = xml.indexOf("]]>", i + 9);
      if (end === -1) fail("an unterminated CDATA section");
      if (stack.length) stack[stack.length - 1].text += xml.slice(i + 9, end);
      i = end + 3;
    } else if (xml.startsWith("<?", i)) {
      const end = xml.indexOf("?>", i + 2);
      if (end === -1) fail("an unterminated processing instruction");
      i = end + 2;
    } else if (xml.startsWith("<!", i)) {
      const end = xml.indexOf(">", i + 2);
      if (end === -1) fail("an unterminated declaration");
      i = end + 1;
    } else if (xml.startsWith("</", i)) {
      const end = xml.indexOf(">", i + 2);
      if (end === -1) fail("an unterminated closing tag");
      const tag = xml.slice(i + 2, end).trim();
      const node = stack.pop();
      if (!node || node.tag !== tag) fail(`a closing </${tag}> with no matching open tag`);
      if (stack.length === 0) root = node;
      i = end + 1;
    } else {
      const end = xml.indexOf(">", i + 1);
      if (end === -1) fail("an unterminated tag");
      let inner = xml.slice(i + 1, end);
      const selfClosing = inner.endsWith("/");
      if (selfClosing) inner = inner.slice(0, -1);
      const tagMatch = /^([^\s/>]+)/.exec(inner);
      if (!tagMatch) fail("a tag with no name");
      const node: XmlNode = { tag: tagMatch[1], attrs: {}, children: [], text: "" };
      const attrRe = /([^\s=/>]+)\s*=\s*"([^"]*)"|([^\s=/>]+)\s*=\s*'([^']*)'/g;
      let am: RegExpExecArray | null;
      const attrText = inner.slice(tagMatch[1].length);
      while ((am = attrRe.exec(attrText)) !== null) {
        node.attrs[am[1] ?? am[3]] = decodeEntities(am[2] ?? am[4] ?? "");
      }
      if (stack.length) stack[stack.length - 1].children.push(node);
      if (selfClosing) {
        if (stack.length === 0) root = node;
      } else {
        stack.push(node);
      }
      i = end + 1;
    }
  }
  if (stack.length) fail(`an unclosed <${stack[stack.length - 1].tag}> tag`);
  if (!root) fail("no root element was found");
  return root;
}

export function findAll(node: XmlNode, tag: string): XmlNode[] {
  const out: XmlNode[] = [];
  const walk = (n: XmlNode) => {
    if (n.tag === tag) out.push(n);
    n.children.forEach(walk);
  };
  walk(node);
  return out;
}

export function child(node: XmlNode, tag: string): XmlNode | undefined {
  return node.children.find((c) => c.tag === tag);
}

export function children(node: XmlNode, tag: string): XmlNode[] {
  return node.children.filter((c) => c.tag === tag);
}

// ------------------------------------------------------ Nmap XML reader ----
// Reads the XML a visitor's OWN Nmap run produced (-oX) and lays it out as a
// readable host/port/service report. This tool reads scan RESULTS; it has
// never sent a packet anywhere and cannot.

export interface NmapPort {
  port: number;
  protocol: string;
  state: string;
  service: string;
  product: string;
  version: string;
  note: string;
}

export interface NmapHost {
  address: string;
  hostname: string;
  state: string;
  osGuess: string;
  ports: NmapPort[];
}

export interface NmapReport {
  hosts: NmapHost[];
  hostsUp: number;
  hostsDown: number;
  openPortCount: number;
  findings: LabFinding[];
}

import type { LabFinding } from "./seclab";

/** Plain-English notes for the services an analyst meets every week. */
export const SERVICE_NOTES: Record<string, string> = {
  ssh: "Remote shell. Normal on servers you administer — make sure it is key-only and patched, because the whole internet knocks on it.",
  telnet: "Remote shell from another era — credentials cross the wire in clear text. If this is open on anything you care about, close it and use SSH.",
  ftp: "File transfer, clear text by default — passwords included. Prefer SFTP; if FTP must stay, it should not face the internet.",
  smtp: "Mail sending. Expected on a mail server; anywhere else, ask why it is listening.",
  dns: "Name service. On a resolver, confirm it does not answer the whole internet (open resolvers get borrowed for amplification attacks).",
  http: "Web traffic, unencrypted. Fine if it only redirects to HTTPS; a real site served over plain HTTP leaks everything its visitors type.",
  https: "Encrypted web traffic. The expected face of a modern site.",
  pop3: "Legacy mail retrieval, clear text unless wrapped. IMAP over TLS is the modern shape.",
  imap: "Mail retrieval. Confirm it requires TLS (993) rather than offering logins in the clear (143).",
  microsoft: "Windows file sharing (SMB). Legitimate inside a network; exposed to the internet it is one of the most-attacked doors there is.",
  "ms-wbt-server": "Windows Remote Desktop. A favorite brute-force target — it should sit behind a VPN, never naked on the internet.",
  mysql: "MySQL database. Databases should talk to application servers, not to the public internet.",
  postgresql: "PostgreSQL database. Same rule as every database: application servers only, never the open internet.",
  redis: "Redis data store. Has no real authentication story for hostile networks — bind it to localhost or a private network, always.",
  mongodb: "MongoDB database. Unauthenticated MongoDB instances have been ransomed by the thousand; never expose one.",
  "http-proxy": "A proxy service. If you did not mean to run an open proxy, someone else is using your bandwidth — and your reputation.",
  vnc: "Remote desktop (VNC). Historically weak authentication; tunnel it over SSH or a VPN, never expose it directly.",
  ldap: "Directory service. Holds the keys to the identity kingdom — it belongs on the internal network only.",
  kerberos: "Authentication service. Internal-network infrastructure; not an internet-facing door.",
  netbios: "Legacy Windows networking chatter. On a modern network it mostly leaks names and invites noise; disable where you can.",
  snmp: "Device management protocol. With a default community string ('public') it hands strangers a map of your network.",
  memcached: "Caching service with no authentication. Exposed instances get used for DDoS amplification — bind it privately.",
  elasticsearch: "Search engine datastore. Exposed Elasticsearch clusters have leaked billions of records; it belongs behind application servers.",
  docker: "Docker's remote API — unauthenticated, it is effectively root on the host. Never expose it to a network you do not fully trust.",
  "rpcbind": "RPC portmapper, a classic amplifier and information leak on internet-facing hosts.",
};

function serviceNote(service: string, port: number): string {
  if (SERVICE_NOTES[service]) return SERVICE_NOTES[service];
  if (port === 445) return SERVICE_NOTES.microsoft;
  if (port === 3389) return SERVICE_NOTES["ms-wbt-server"];
  if (port === 6379) return SERVICE_NOTES.redis;
  if (port === 2375 || port === 2376) return SERVICE_NOTES.docker;
  if (port === 9200) return SERVICE_NOTES.elasticsearch;
  if (port === 11211) return SERVICE_NOTES.memcached;
  if (port === 161) return SERVICE_NOTES.snmp;
  return "";
}

const DANGER_SERVICES: Record<string, string> = {
  telnet: "Telnet is open",
  "microsoft-ds": "SMB is exposed",
  "ms-wbt-server": "Remote Desktop is exposed",
  redis: "Redis is exposed",
  mongodb: "MongoDB is exposed",
  memcached: "Memcached is exposed",
  elasticsearch: "Elasticsearch is exposed",
  docker: "The Docker API is exposed",
};

export function parseNmapXml(xml: string): NmapReport {
  const root = parseXml(xml);
  if (root.tag !== "nmaprun") {
    throw new Error("That XML is not an Nmap result file — the root element should be <nmaprun>. Export with nmap -oX and use that file.");
  }
  const hosts: NmapHost[] = [];
  let hostsDown = 0;
  let openPortCount = 0;
  const findings: LabFinding[] = [];
  for (const hostNode of children(root, "host")) {
    const state = child(hostNode, "status")?.attrs.state ?? "unknown";
    const address =
      children(hostNode, "address").find((a) => a.attrs.addrtype === "ipv4" || a.attrs.addrtype === "ipv6")?.attrs.addr ??
      child(hostNode, "address")?.attrs.addr ?? "unknown";
    if (state !== "up") { hostsDown++; continue; }
    const hostname = child(hostNode, "hostnames")
      ? child(child(hostNode, "hostnames")!, "hostname")?.attrs.name ?? ""
      : "";
    const osGuess = child(hostNode, "os")
      ? child(child(hostNode, "os")!, "osmatch")?.attrs.name ?? ""
      : "";
    const ports: NmapPort[] = [];
    const portsNode = child(hostNode, "ports");
    if (portsNode) {
      for (const p of children(portsNode, "port")) {
        const portState = child(p, "state")?.attrs.state ?? "";
        const svc = child(p, "service");
        const service = svc?.attrs.name ?? "";
        const entry: NmapPort = {
          port: Number(p.attrs.portid ?? 0),
          protocol: p.attrs.protocol ?? "",
          state: portState,
          service,
          product: svc?.attrs.product ?? "",
          version: [svc?.attrs.version, svc?.attrs.extrainfo].filter(Boolean).join(" "),
          note: serviceNote(service, Number(p.attrs.portid ?? 0)),
        };
        ports.push(entry);
        if (portState === "open") {
          openPortCount++;
          const danger = DANGER_SERVICES[service] ?? (entry.port === 445 ? DANGER_SERVICES["microsoft-ds"] : undefined) ?? (entry.port === 2375 || entry.port === 2376 ? DANGER_SERVICES.docker : undefined);
          if (danger) {
            findings.push({
              severity: "bad",
              title: `${danger} on ${address} (${entry.port}/${entry.protocol})`,
              detail: entry.note || "This service is a standing invitation when it faces a network you do not control. If this scan ran from outside your perimeter, treat it as exposed and close or shelter it.",
            });
          }
        }
      }
    }
    hosts.push({ address, hostname, state, osGuess, ports });
  }
  if (hosts.length > 0 && findings.length === 0) {
    findings.push({
      severity: "good",
      title: "No notorious doors standing open",
      detail: "None of the services that make headlines (Telnet, exposed databases, open Docker APIs, naked RDP/SMB) appear in this scan. That is the floor, not the ceiling — version freshness and configuration still decide how safe each open service really is.",
    });
  }
  return { hosts, hostsUp: hosts.length, hostsDown, openPortCount, findings };
}
