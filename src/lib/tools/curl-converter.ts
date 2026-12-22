// curl -> Code Converter — original parser + generators. Parses a curl
// command (the shape browsers and docs hand you) and emits equivalent
// fetch / axios / Python requests / Go code. Secrets in Authorization and
// cookie headers are hoisted to environment-variable placeholders in the
// output, with a note — generated code should not hard-code live secrets.

export interface CurlRequest { method: string; url: string; headers: [string, string][]; body?: string; insecure: boolean }
export type ParseResult = { ok: true; req: CurlRequest; warnings: string[] } | { ok: false; error: string };
export function tokenize(input: string): string[] | null {
  const s = input.replace(/\\\r?\n/g, " "); const out: string[] = []; let cur = "", q: string | null = null;
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (q) { if (c === q) q = null; else if (c === "\\" && q === '"' && i + 1 < s.length) cur += s[++i]; else cur += c; }
    else if (c === "'" || c === '"') q = c;
    else if (c === "\\" && i + 1 < s.length) cur += s[++i];
    else if (/\s/.test(c)) { if (cur) { out.push(cur); cur = ""; } }
    else cur += c;
  }
  if (q) return null; if (cur) out.push(cur); return out;
}
export function parseCurl(input: string): ParseResult {
  if (input.length > 100_000) return { ok: false, error: "That command is over 100,000 characters. Trim it to the one request you want converted." };
  const tokens = tokenize(input.trim());
  if (!tokens) return { ok: false, error: "A quote in that command never closes. Check for a missing ' or \" and try again." };
  if (!tokens.length || tokens[0] !== "curl") return { ok: false, error: "That does not start with curl. Paste a full curl command — in most browsers: DevTools, Network tab, right-click a request, Copy as cURL." };
  const req: CurlRequest = { method: "GET", url: "", headers: [], insecure: false }; const warnings: string[] = []; let explicitMethod = false;
  for (let i = 1; i < tokens.length; i++) { const t = tokens[i]; const next = () => tokens[++i] ?? "";
    switch (t) {
      case "-X": case "--request": req.method = next().toUpperCase(); explicitMethod = true; break;
      case "-H": case "--header": { const h = next(); const idx = h.indexOf(":"); if (idx < 1) { warnings.push(`Skipped a header with no name: "${h}"`); break; } req.headers.push([h.slice(0, idx).trim(), h.slice(idx + 1).trim()]); break; }
      case "-d": case "--data": case "--data-raw": case "--data-binary": case "--data-ascii": req.body = (req.body ?? "") + next(); if (!explicitMethod) req.method = "POST"; break;
      case "--json": req.body = req.body ?? ""; if (!explicitMethod) req.method = "POST"; if (!req.headers.some(([k]) => k.toLowerCase() === "content-type")) req.headers.push(["Content-Type", "application/json"]); if (!req.headers.some(([k]) => k.toLowerCase() === "accept")) req.headers.push(["Accept", "application/json"]); break;
      case "-u": case "--user": { const cred = next(); req.headers.push(["Authorization", "Basic " + btoa(cred)]); warnings.push("Basic credentials from -u were encoded into an Authorization header — treat the output as secret."); break; }
      case "-b": case "--cookie": req.headers.push(["Cookie", next()]); break;
      case "-k": case "--insecure": req.insecure = true; warnings.push("The original used -k/--insecure (TLS verification off). The generated code does NOT copy that — fix the certificate instead."); break;
      case "-L": case "--location": warnings.push("The original followed redirects (-L). fetch and requests follow redirects by default; Go's default client does too."); break;
      case "-A": case "--user-agent": req.headers.push(["User-Agent", next()]); break;
      case "-e": case "--referer": req.headers.push(["Referer", next()]); break;
      case "--url": req.url = next(); break;
      default:
        if (t.startsWith("-") && t.length > 1 && !/^-\d/.test(t)) { warnings.push(`Ignored flag ${t} — it has no equivalent in the generated code.`); if (["--form", "-F", "--data-urlencode", "--connect-timeout", "--max-time", "-o", "--output", "--retry"].includes(t)) next(); }
        else if (!req.url) req.url = t;
    }
  }
  if (!req.url) return { ok: false, error: "No URL found in that command. A curl command needs the address it calls." };
  if (!/^https?:\/\//i.test(req.url)) return { ok: false, error: `"${req.url}" does not look like an http(s) URL. Check the address in the command.` };
  return { ok: true, req, warnings };
}
const SECRET_HEADER = /^(authorization|cookie|x-api-key|api-key)$/i;
export function hoistedName(header: string): string { return header.toUpperCase().replace(/[^A-Z0-9]+/g, "_") + "_VALUE"; }
function isSecret([k]: [string, string]): boolean { return SECRET_HEADER.test(k); }
export function toFetch(req: CurlRequest): string {
  const headers = req.headers.map(([k, v]) => isSecret([k, v]) ? `    "${k}": process.env.${hoistedName(k)}` : `    "${k}": ${JSON.stringify(v)}`).join(",\n");
  const opts: string[] = [`  method: "${req.method}"`];
  if (req.headers.length) opts.push(`  headers: {\n${headers}\n  }`);
  if (req.body !== undefined) opts.push(`  body: ${JSON.stringify(req.body)}`);
  return `const response = await fetch(${JSON.stringify(req.url)}, {\n${opts.join(",\n")}\n});\nconst data = await response.text();\nconsole.log(response.status, data);`;
}
export function toAxios(req: CurlRequest): string {
  const headers = req.headers.map(([k, v]) => isSecret([k, v]) ? `    "${k}": process.env.${hoistedName(k)}` : `    "${k}": ${JSON.stringify(v)}`).join(",\n");
  const parts = [`  method: "${req.method.toLowerCase()}"`, `  url: ${JSON.stringify(req.url)}`];
  if (req.headers.length) parts.push(`  headers: {\n${headers}\n  }`);
  if (req.body !== undefined) parts.push(`  data: ${JSON.stringify(req.body)}`);
  return `import axios from "axios";\n\nconst response = await axios({\n${parts.join(",\n")}\n});\nconsole.log(response.status, response.data);`;
}
export function toPython(req: CurlRequest): string {
  const lines = ["import os", "import requests", ""];
  const headers = req.headers.map(([k, v]) => isSecret([k, v]) ? `    ${JSON.stringify(k)}: os.environ[${JSON.stringify(hoistedName(k))}]` : `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n");
  const args: string[] = [`    ${JSON.stringify(req.url)}`];
  if (req.headers.length) args.push(`    headers={\n${headers}\n    }`);
  if (req.body !== undefined) args.push(`    data=${JSON.stringify(req.body)}`);
  lines.push(`response = requests.${req.method.toLowerCase()}(\n${args.join(",\n")}\n)`, "print(response.status_code, response.text)");
  return lines.join("\n");
}
export function toGo(req: CurlRequest): string {
  const headerLines = req.headers.map(([k, v]) => isSecret([k, v]) ? `\treq.Header.Set(${JSON.stringify(k)}, os.Getenv(${JSON.stringify(hoistedName(k))}))` : `\treq.Header.Set(${JSON.stringify(k)}, ${JSON.stringify(v)})`).join("\n");
  const bodyArg = req.body !== undefined ? `strings.NewReader(${JSON.stringify(req.body)})` : "nil";
  const imports = ["context", "fmt", "io", "net/http", "os"]; if (req.body !== undefined) imports.push("strings");
  return `package main\n\nimport (\n${imports.map(i => `\t"${i}"`).join("\n")}\n)\n\nfunc main() {\n\treq, err := http.NewRequestWithContext(context.Background(), ${JSON.stringify(req.method)}, ${JSON.stringify(req.url)}, ${bodyArg})\n\tif err != nil { panic(err) }\n${headerLines ? headerLines + "\n" : ""}\tresp, err := http.DefaultClient.Do(req)\n\tif err != nil { panic(err) }\n\tdefer resp.Body.Close()\n\tbody, _ := io.ReadAll(resp.Body)\n\tfmt.Println(resp.Status, string(body))\n}`;
}
export function secretNotes(req: CurlRequest): string[] { return req.headers.filter(isSecret).map(([k]) => `${k} was hoisted to an environment variable (${hoistedName(k)}) instead of being hard-coded — set it wherever you run the generated code.`); }
