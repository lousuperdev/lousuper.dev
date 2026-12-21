// OPEN SESAME — a minimal MCP (Model Context Protocol) stdio server for
// the lousuper.dev toolbox. JSON-RPC 2.0 over stdin/stdout, implemented by
// hand with no external SDK. Protocol version 2024-11-05.
//
// Supported methods: initialize, notifications/initialized, ping,
// tools/list, tools/call.
import { createHash, randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
const PROTOCOL_VERSION = "2024-11-05";
const SERVER_INFO = { name: "lousuper.dev", version: "0.1.0" };
const TOOLS = [
    {
        name: "hash_text",
        description: "Compute the SHA-256 hex digest of a text string (HASH SLINGER).",
        inputSchema: {
            type: "object",
            properties: {
                text: { type: "string", description: "The text to hash." },
            },
            required: ["text"],
        },
    },
    {
        name: "generate_uuid",
        description: "Generate one or more UUID v4 values (SNOWFLAKE).",
        inputSchema: {
            type: "object",
            properties: {
                count: {
                    type: "number",
                    description: "How many UUIDs to generate, 1–100. Default 1.",
                },
            },
        },
    },
    {
        name: "password_strength",
        description: "Estimate a password's entropy in bits and give a plain-English strength verdict (MUSCLE METER). The password is processed locally and never stored or sent anywhere.",
        inputSchema: {
            type: "object",
            properties: {
                password: { type: "string", description: "The password to assess." },
            },
            required: ["password"],
        },
    },
];
function send(message) {
    process.stdout.write(JSON.stringify(message) + "\n");
}
function result(id, value) {
    send({ jsonrpc: "2.0", id, result: value });
}
function rpcError(id, code, message) {
    send({ jsonrpc: "2.0", id, error: { code, message } });
}
function textContent(text, isError = false) {
    return {
        content: [{ type: "text", text }],
        ...(isError ? { isError: true } : {}),
    };
}
function estimateEntropy(password) {
    let pool = 0;
    if (/[a-z]/.test(password))
        pool += 26;
    if (/[A-Z]/.test(password))
        pool += 26;
    if (/[0-9]/.test(password))
        pool += 10;
    if (/[^a-zA-Z0-9]/.test(password))
        pool += 33;
    const bits = pool === 0 ? 0 : Math.round(password.length * Math.log2(pool));
    const verdict = bits < 28
        ? "Very weak — guessable almost instantly."
        : bits < 36
            ? "Weak — fine for throwaway accounts only."
            : bits < 60
                ? "Fair — acceptable for low-value accounts."
                : bits < 80
                    ? "Strong — good for most accounts."
                    : "Excellent — suitable for high-value accounts.";
    return { bits, verdict };
}
function callTool(name, args) {
    switch (name) {
        case "hash_text": {
            const text = args.text;
            if (typeof text !== "string") {
                return textContent('Argument "text" must be a string.', true);
            }
            const digest = createHash("sha256").update(text, "utf8").digest("hex");
            return textContent(digest);
        }
        case "generate_uuid": {
            const raw = typeof args.count === "number" ? args.count : 1;
            const count = Math.min(100, Math.max(1, Math.floor(raw)));
            return textContent(Array.from({ length: count }, () => randomUUID()).join("\n"));
        }
        case "password_strength": {
            const password = args.password;
            if (typeof password !== "string") {
                return textContent('Argument "password" must be a string.', true);
            }
            const { bits, verdict } = estimateEntropy(password);
            return textContent(`Entropy estimate: ~${bits} bits. ${verdict} ` +
                "(Simple pool-size estimate — it does not detect dictionary words or patterns.)");
        }
        default:
            return null;
    }
}
function handle(request) {
    const id = request.id ?? null;
    const isNotification = request.id === undefined;
    switch (request.method) {
        case "initialize": {
            const params = request.params ?? {};
            const clientVersion = typeof params.protocolVersion === "string"
                ? params.protocolVersion
                : PROTOCOL_VERSION;
            result(id, {
                protocolVersion: clientVersion,
                capabilities: { tools: {} },
                serverInfo: SERVER_INFO,
            });
            break;
        }
        case "notifications/initialized":
        case "notifications/cancelled":
            // Notifications get no response.
            break;
        case "ping":
            if (!isNotification)
                result(id, {});
            break;
        case "tools/list":
            result(id, { tools: TOOLS });
            break;
        case "tools/call": {
            const params = request.params ?? {};
            const name = typeof params.name === "string" ? params.name : "";
            const args = typeof params.arguments === "object" && params.arguments !== null
                ? params.arguments
                : {};
            const outcome = callTool(name, args);
            if (outcome === null) {
                rpcError(id, -32602, `Unknown tool: ${name || "(missing name)"}`);
            }
            else {
                result(id, outcome);
            }
            break;
        }
        default:
            if (!isNotification) {
                rpcError(id, -32601, `Method not found: ${request.method ?? ""}`);
            }
    }
}
const rl = createInterface({ input: process.stdin, terminal: false });
rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed)
        return;
    let parsed;
    try {
        parsed = JSON.parse(trimmed);
    }
    catch {
        rpcError(null, -32700, "Parse error: input was not valid JSON.");
        return;
    }
    try {
        handle(parsed);
    }
    catch {
        rpcError(parsed.id ?? null, -32603, "Internal error.");
    }
});
