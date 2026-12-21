// Minimal ambient typings for the two WASM codec packages used by the
// Compression Lab. zstd-codec ships no TypeScript types at all, and
// brotli-wasm's shipped types describe its Node entry point, so these
// declarations cover exactly the surface src/lib/tools/compression.ts and
// src/components/tools/group-compression.tsx call — nothing more.

declare module "brotli-wasm" {
  /** Options accepted by brotli-wasm's compress(). Quality is 0–11. */
  export interface BrotliCompressOptions {
    quality?: number;
  }

  export interface BrotliModule {
    compress(buf: Uint8Array, options?: BrotliCompressOptions): Uint8Array;
    decompress(buf: Uint8Array): Uint8Array;
  }

  /**
   * The package's default export is not the module itself: it is a promise
   * that resolves to the module once the WASM binary has been initialised.
   * Usage: `const brotli = await (await import("brotli-wasm")).default;`
   */
  const ready: Promise<BrotliModule>;
  export default ready;
}

declare module "zstd-codec" {
  /** The one-shot codec: `new zstd.Simple()`. Methods return null on failure. */
  export interface ZstdSimple {
    /** compression_level is 1–22 (3 is zstd's own default). */
    compress(content_bytes: Uint8Array, compression_level?: number): Uint8Array | null;
    decompress(compressed_bytes: Uint8Array): Uint8Array | null;
  }

  export interface ZstdModule {
    Simple: new () => ZstdSimple;
  }

  /**
   * zstd-codec is callback-style: ZstdCodec.run hands you the initialised
   * module from inside the callback once the Emscripten runtime is ready.
   * The WASM binary ships embedded as a data URI in the binding, so no
   * separate .wasm fetch is involved.
   */
  export const ZstdCodec: {
    run(callback: (zstd: ZstdModule) => void): void;
  };
}
