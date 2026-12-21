// Runtime loaders for engines that ship as self-hosted static files instead
// of bundled npm imports. Turbopack cannot bundle @ffmpeg/ffmpeg (it builds
// a Worker from a runtime URL) or esbuild-wasm's Node entry, so both are
// served unmodified from /public and imported at runtime with bundling
// skipped. Types still come from the npm packages (type-only, erased).

import type { FFmpeg } from "@ffmpeg/ffmpeg";
import type * as Esbuild from "esbuild-wasm";

export type { FFmpeg };

const FFMPEG_MODULE_URL: string = "/ffmpeg/index.js";
const ESBUILD_MODULE_URL: string = "/esbuild/browser.js";

let ffmpegModule: Promise<typeof import("@ffmpeg/ffmpeg")> | null = null;

/** Create a fresh FFmpeg instance from the self-hosted wrapper build. */
export async function createFFmpeg(): Promise<FFmpeg> {
  ffmpegModule ??= import(/* turbopackIgnore: true */ FFMPEG_MODULE_URL) as Promise<typeof import("@ffmpeg/ffmpeg")>;
  const mod = await ffmpegModule;
  return new mod.FFmpeg();
}

/** Load the esbuild-wasm browser build from this site's static files. */
export function loadEsbuildModule(): Promise<typeof Esbuild> {
  return import(/* turbopackIgnore: true */ ESBUILD_MODULE_URL) as Promise<typeof Esbuild>;
}
