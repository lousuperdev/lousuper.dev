"use client";

import { useState } from "react";
import { decryptVault, encryptVault, isVaultEnvelope } from "@/lib/tools/vault";
import { ActionButton, CopyButton, ErrorBox, Field, inputClass, textareaClass } from "@/components/ui";

const WARNING = "The passphrase is never stored or sent anywhere — it exists only in this tab while you type. Lose it and the notes are gone forever, by design. There is no reset, no recovery, and no copy on any server — that's not a limitation, that's the product.";

function downloadText(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export function ZeroKnowledgeVault() {
  const [mode, setMode] = useState<"create" | "open">("create");
  const [note, setNote] = useState("");
  const [envelope, setEnvelope] = useState("");
  const [opened, setOpened] = useState("");
  const [pass1, setPass1] = useState("");
  const [pass2, setPass2] = useState("");
  const [openPass, setOpenPass] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  async function encrypt() {
    setError(null); setStatus("");
    if (!note.trim()) return setError("Write a note first.");
    if (pass1.length < 8) return setError("Use a passphrase of at least 8 characters — longer is stronger.");
    if (pass1 !== pass2) return setError("Passphrases do not match.");
    setBusy(true);
    try {
      setEnvelope(await encryptVault(note, pass1));
      setStatus("Encrypted. Save the vault text somewhere safe — it is useless without your passphrase, and your passphrase is nowhere in it.");
    } catch (e) { setError(e instanceof Error ? e.message : "Encryption failed."); }
    finally { setBusy(false); setPass1(""); setPass2(""); }
  }

  async function decrypt() {
    setError(null); setStatus("");
    if (!isVaultEnvelope(envelope)) return setError("That does not look like a vault file — paste the full envelope text.");
    setBusy(true);
    try {
      setOpened(await decryptVault(envelope, openPass));
      setStatus("Decrypted — shown only here, in this tab.");
    } catch (e) { setError(e instanceof Error ? e.message : "Wrong passphrase or corrupted vault file"); }
    finally { setBusy(false); setOpenPass(""); }
  }

  return (
    <div className="space-y-5">
      <div role="alert" className="rounded-lg border border-amber-400/50 bg-amber-400/10 px-4 py-3 text-sm leading-relaxed text-amber-200">{WARNING}</div>
      <div className="flex gap-2" role="tablist" aria-label="Vault mode">
        <ActionButton primary={mode === "create"} onClick={() => { setMode("create"); setError(null); }}>Create a vault</ActionButton>
        <ActionButton primary={mode === "open"} onClick={() => { setMode("open"); setError(null); }}>Open a vault</ActionButton>
      </div>
      <ErrorBox message={error} />
      {status && <p className="text-sm text-emerald-300">{status}</p>}
      {mode === "create" ? (
        <div className="space-y-4">
          <Field label="Note / secret text">
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={7} className={textareaClass} placeholder="Everything you want locked away…" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Passphrase"><input type="password" autoComplete="new-password" value={pass1} onChange={(e) => setPass1(e.target.value)} className={inputClass} /></Field>
            <Field label="Confirm passphrase"><input type="password" autoComplete="new-password" value={pass2} onChange={(e) => setPass2(e.target.value)} className={inputClass} /></Field>
          </div>
          <ActionButton primary onClick={() => void encrypt()}>{busy ? "Encrypting…" : "Encrypt"}</ActionButton>
          {envelope && (
            <div className="space-y-2">
              <Field label="Your vault (encrypted envelope)">
                <textarea readOnly value={envelope} rows={7} className={textareaClass} />
              </Field>
              <div className="flex gap-2">
                <CopyButton text={envelope} label="Copy vault" />
                <ActionButton onClick={() => downloadText(envelope, "note.vault.txt")}>Download .vault.txt</ActionButton>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <Field label="Vault file (.vault.txt)">
            <input type="file" accept=".txt,text/plain" className={inputClass} onChange={async (e) => { const f = e.target.files?.[0]; if (f) setEnvelope(await f.text()); }} />
          </Field>
          <Field label="…or paste the vault envelope">
            <textarea value={envelope} onChange={(e) => setEnvelope(e.target.value)} rows={7} className={textareaClass} placeholder='{"v":1,"kdf":"PBKDF2-SHA256",…}' />
          </Field>
          <Field label="Passphrase"><input type="password" autoComplete="off" value={openPass} onChange={(e) => setOpenPass(e.target.value)} className={inputClass} /></Field>
          <ActionButton primary onClick={() => void decrypt()}>{busy ? "Decrypting…" : "Decrypt"}</ActionButton>
          {opened && (
            <div className="space-y-2">
              <Field label="Decrypted note">
                <textarea readOnly value={opened} rows={7} className={textareaClass} />
              </Field>
              <CopyButton text={opened} label="Copy note" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
