// POCKET KNIFE popup — quick tools, all local (WebCrypto + crypto.getRandomValues).
"use strict";

const hashInput = document.getElementById("hash-input");
const hashOutput = document.getElementById("hash-output");
const uuidOutput = document.getElementById("uuid-output");
const passwordOutput = document.getElementById("password-output");

let lastResult = "";

function remember(value) {
  lastResult = value;
  // Persist the last generated values so reopening the popup is not a blank slate.
  chrome.storage.local.set({ lastResult: value }).catch(() => undefined);
}

async function hashText(text) {
  if (!text) {
    hashOutput.textContent = "";
    return;
  }
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text)
  );
  const hex = [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  hashOutput.textContent = hex;
  remember(hex);
}

function newUuid() {
  const value = crypto.randomUUID();
  uuidOutput.textContent = value;
  remember(value);
}

const PASSWORD_SETS =
  "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*()-_=+";

function newPassword() {
  const length = 20;
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  const value = [...bytes]
    .map((b) => PASSWORD_SETS[b % PASSWORD_SETS.length])
    .join("");
  passwordOutput.textContent = value;
  remember(value);
}

hashInput.addEventListener("input", () => {
  hashText(hashInput.value).catch(() => undefined);
});
document.getElementById("uuid-btn").addEventListener("click", newUuid);
document
  .getElementById("password-btn")
  .addEventListener("click", newPassword);
document.getElementById("copy-btn").addEventListener("click", async () => {
  const target =
    lastResult ||
    hashOutput.textContent ||
    uuidOutput.textContent ||
    passwordOutput.textContent;
  if (target) await navigator.clipboard.writeText(target).catch(() => undefined);
});

// Restore the last result, then seed fresh values.
chrome.storage.local
  .get("lastResult")
  .then((stored) => {
    if (typeof stored.lastResult === "string") lastResult = stored.lastResult;
  })
  .catch(() => undefined)
  .finally(() => {
    newUuid();
    newPassword();
  });
