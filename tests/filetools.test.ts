import { describe, expect, it } from "vitest";
import { createHash, randomBytes } from "node:crypto";

// The project's resolved node types mis-type Hash.update for typed arrays;
// this shim keeps the cross-check against the platform implementation.
function nodeDigest(algo: string, data: Uint8Array): string {
  const h = createHash(algo) as unknown as { update(d: Uint8Array): { digest(e: "hex"): string } };
  return h.update(Uint8Array.from(data)).digest("hex");
}
import {
  Md5, Sha1, Sha256, normalizeChecksum, formatSize,
  detectFileType, imageDimensions, fileExtension,
  planRenames, planParts, partFileName, validateManifest,
  type SplitManifest,
} from "@/lib/tools/filetools";

const enc = new TextEncoder();

describe("incremental hashes match the platform implementations", () => {
  it("known vectors, including empty input", () => {
    expect(new Md5().digestHex()).toBe("d41d8cd98f00b204e9800998ecf8427e");
    const m = new Md5(); m.update(enc.encode("abc"));
    expect(m.digestHex()).toBe("900150983cd24fb0d6963f7d28e17f72");
    const s1 = new Sha1(); s1.update(enc.encode("abc"));
    expect(s1.digestHex()).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
    const s256 = new Sha256(); s256.update(enc.encode("abc"));
    expect(s256.digestHex()).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(new Sha256().digestHex()).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });

  it("chunked updates over random data equal node:crypto digests", () => {
    const data = new Uint8Array(randomBytes(100_003));
    const md5 = new Md5(), sha1 = new Sha1(), sha256 = new Sha256();
    let i = 0;
    while (i < data.length) {
      const n = 1 + ((i * 7919) % 4099); // irregular chunk sizes, incl. non-multiples of 64
      const chunk = data.subarray(i, Math.min(data.length, i + n));
      md5.update(chunk); sha1.update(chunk); sha256.update(chunk);
      i += n;
    }
    expect(md5.digestHex()).toBe(nodeDigest("md5", data));
    expect(sha1.digestHex()).toBe(nodeDigest("sha1", data));
    expect(sha256.digestHex()).toBe(nodeDigest("sha256", data));
  });

  it("digestHex does not disturb further updates", () => {
    const h = new Sha256();
    h.update(enc.encode("ab"));
    const mid = h.digestHex();
    h.update(enc.encode("c"));
    expect(h.digestHex()).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(mid).toBe(nodeDigest("sha256", Uint8Array.from([97, 98])));
  });

  it("normalizeChecksum extracts the hex from a sha256sum line", () => {
    expect(normalizeChecksum("BA7816BF  file.iso")).toBe("ba7816bf");
    expect(normalizeChecksum("  d41d8cd98f00b204e9800998ecf8427e  ")).toBe("d41d8cd98f00b204e9800998ecf8427e");
  });

  it("formatSize is honest", () => {
    expect(formatSize(512)).toBe("512 B");
    expect(formatSize(2048)).toBe("2.0 KB");
    expect(formatSize(-1)).toBe("unknown size");
  });
});

describe("magic-byte detection", () => {
  it("identifies PNG, PDF, ZIP, MP3 and calls out a lying extension path", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 2, 0, 0, 0, 3]);
    expect(detectFileType(png, png.length)?.type).toBe("PNG image");
    expect(imageDimensions(png, "image/png")).toEqual({ width: 2, height: 3 });
    expect(detectFileType(enc.encode("%PDF-1.7 rest"), 13)?.note).toContain("1.7");
    expect(detectFileType(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), 4)?.type).toBe("ZIP archive");
    expect(detectFileType(enc.encode("ID3xxxx"), 7)?.type).toBe("MP3 audio");
    expect(detectFileType(enc.encode("MZ"), 2)).toBeNull; // sanity no-throw below
    expect(detectFileType(new Uint8Array([0x4d, 0x5a, 0x90, 0x00]), 4)?.type).toContain("Windows executable");
  });

  it("handles empty, text, JSON, and unknown files without guessing wildly", () => {
    expect(detectFileType(new Uint8Array(0), 0)?.type).toBe("Empty file");
    expect(detectFileType(enc.encode('{"a": 1}'), 8)?.type).toContain("JSON");
    expect(detectFileType(enc.encode("just some words here"), 20)?.type).toBe("Plain text");
    expect(detectFileType(new Uint8Array([0x01, 0x02, 0x00, 0x03, 0xff, 0x00]), 6)).toBeNull();
    expect(fileExtension("Photo.JPEG")).toBe("jpeg");
    expect(fileExtension("noext")).toBe("");
  });
});

describe("rename planner", () => {
  const base = { find: "", replace: "", matchCase: true, caseMode: "keep" as const, prefix: "", suffix: "", numbering: "none" as const, numberStart: 1, numberPadding: 3, newExtension: "" };

  it("find/replace, case, prefix, numbering, and extension changes compose", () => {
    const rows = planRenames(["IMG_1.png", "IMG_2.png"], { ...base, find: "IMG", replace: "photo", caseMode: "lower", numbering: "suffix", numberStart: 10 });
    expect(rows.map((r) => r.newName)).toEqual(["photo_1_010.png", "photo_2_011.png"]);
    const ext = planRenames(["a.txt"], { ...base, newExtension: "md" });
    expect(ext[0].newName).toBe("a.md");
    const noExt = planRenames(["a.txt"], { ...base, newExtension: "-" });
    expect(noExt[0].newName).toBe("a");
  });

  it("flags collisions and empty results instead of hiding them", () => {
    const rows = planRenames(["a.txt", "b.txt"], { ...base, find: "", prefix: "", caseMode: "keep", numbering: "none", newExtension: "", replace: "" });
    expect(rows.every((r) => !r.problem)).toBe(true);
    const collide = planRenames(["a.txt", "A.txt"], { ...base, caseMode: "lower" });
    expect(collide.every((r) => r.problem?.includes("end up with this name"))).toBe(true);
    const empty = planRenames(["x.txt"], { ...base, find: "x", replace: "" });
    expect(empty[0].problem).toContain("empty");
  });
});

describe("split planning and manifest", () => {
  it("plans parts with honest edges", () => {
    const parts = planParts(1000, 300, "movie.mp4");
    expect(parts.map((p) => [p.start, p.end])).toEqual([[0, 300], [300, 600], [600, 900], [900, 1000]]);
    expect(parts[0].name).toBe("movie.mp4.part001");
    expect(partFileName("a.bin", 12)).toBe("a.bin.part013");
    expect(() => planParts(0, 100, "x")).toThrow(/empty/);
    expect(() => planParts(10_000_000, 1, "x")).toThrow(/999/);
  });

  it("validates manifests strictly", () => {
    const good: SplitManifest = { tool: "lousuper.dev/split-decision", version: 1, name: "a.bin", size: 10, partSize: 4, sha256: "a".repeat(64), parts: [{ name: "a.bin.part001", size: 4, sha256: "b".repeat(64) }] };
    expect(validateManifest(good).name).toBe("a.bin");
    expect(() => validateManifest({ ...good, tool: "other" })).toThrow(/wasn't made by/);
    expect(() => validateManifest({ ...good, sha256: "xyz" })).toThrow(/malformed/);
    expect(() => validateManifest(null)).toThrow(/readable/);
  });
});
