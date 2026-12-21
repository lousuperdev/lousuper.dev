#!/usr/bin/env node
// COMMAND DECK — lousuper.dev toolbox on the command line.
// Pure local logic (node:crypto); nothing is sent anywhere.
import { createHash, randomBytes, randomUUID } from "node:crypto";
const ALGOS = {
    "sha-1": "sha1",
    "sha-256": "sha256",
    "sha-384": "sha384",
    "sha-512": "sha512",
};
function fail(message) {
    console.error(`Error: ${message}`);
    console.error('Run "lousuper.dev --help" for usage.');
    process.exit(1);
}
function usage() {
    console.log(`lousuper.dev — COMMAND DECK

Usage:
  lousuper.dev hash <text> [--algo SHA-1|SHA-256|SHA-384|SHA-512]
  lousuper.dev base64 encode|decode <text>
  lousuper.dev uuid [count]
  lousuper.dev password [--length n]
  lousuper.dev slug <text>

Everything runs locally. No network, no tracking.`);
}
/** Pull a "--flag value" pair out of args, returning [value, rest]. */
function takeFlag(args, flag) {
    const i = args.indexOf(flag);
    if (i === -1)
        return [undefined, args];
    const value = args[i + 1];
    if (value === undefined)
        fail(`Flag ${flag} needs a value.`);
    return [value, [...args.slice(0, i), ...args.slice(i + 2)]];
}
function cmdHash(args) {
    const [algoRaw, rest] = takeFlag(args, "--algo");
    const text = rest.join(" ");
    if (!text)
        fail("hash needs text: lousuper.dev hash <text>");
    const key = (algoRaw ?? "SHA-256").toLowerCase();
    const nodeAlgo = ALGOS[key];
    if (!nodeAlgo) {
        fail(`Unknown algorithm "${algoRaw}". Use SHA-1, SHA-256, SHA-384, or SHA-512.`);
    }
    console.log(createHash(nodeAlgo).update(text, "utf8").digest("hex"));
}
function cmdBase64(args) {
    const [mode, ...rest] = args;
    const text = rest.join(" ");
    if (mode !== "encode" && mode !== "decode") {
        fail("base64 needs a mode: lousuper.dev base64 encode|decode <text>");
    }
    if (!text)
        fail("base64 needs text.");
    if (mode === "encode") {
        console.log(Buffer.from(text, "utf8").toString("base64"));
    }
    else {
        if (!/^[A-Za-z0-9+/]+={0,2}$/.test(text.trim())) {
            fail("Input is not valid Base64 text.");
        }
        console.log(Buffer.from(text.trim(), "base64").toString("utf8"));
    }
}
function cmdUuid(args) {
    let count = 1;
    if (args[0] !== undefined) {
        const parsed = Number(args[0]);
        if (!Number.isInteger(parsed) || parsed < 1) {
            fail("uuid count must be a positive integer.");
        }
        count = Math.min(parsed, 1000);
    }
    for (let i = 0; i < count; i++)
        console.log(randomUUID());
}
const PASSWORD_SETS = {
    lower: "abcdefghijkmnopqrstuvwxyz",
    upper: "ABCDEFGHJKLMNPQRSTUVWXYZ",
    digits: "23456789",
    symbols: "!@#$%^&*()-_=+",
};
function cmdPassword(args) {
    const [lengthRaw] = takeFlag(args, "--length");
    let length = 20;
    if (lengthRaw !== undefined) {
        const parsed = Number(lengthRaw);
        if (!Number.isInteger(parsed) || parsed < 4) {
            fail("password --length must be an integer of at least 4.");
        }
        length = Math.min(parsed, 512);
    }
    const alphabet = PASSWORD_SETS.lower + PASSWORD_SETS.upper + PASSWORD_SETS.digits + PASSWORD_SETS.symbols;
    // Guarantee one character from each set, fill the rest at random, shuffle.
    const chars = [];
    for (const set of Object.values(PASSWORD_SETS)) {
        chars.push(set[randomBytes(1)[0] % set.length]);
    }
    const pool = randomBytes(length);
    for (let i = chars.length; i < length; i++) {
        chars.push(alphabet[pool[i] % alphabet.length]);
    }
    for (let i = chars.length - 1; i > 0; i--) {
        const j = randomBytes(1)[0] % (i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    console.log(chars.join(""));
}
function cmdSlug(args) {
    const text = args.join(" ");
    if (!text)
        fail("slug needs text: lousuper.dev slug <text>");
    const slug = text
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    console.log(slug);
}
const [command, ...args] = process.argv.slice(2);
switch (command) {
    case "hash":
        cmdHash(args);
        break;
    case "base64":
        cmdBase64(args);
        break;
    case "uuid":
        cmdUuid(args);
        break;
    case "password":
        cmdPassword(args);
        break;
    case "slug":
        cmdSlug(args);
        break;
    case "--help":
    case "-h":
    case "help":
    case undefined:
        usage();
        break;
    default:
        fail(`Unknown command "${command}".`);
}
