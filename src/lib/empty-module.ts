// Stub target for Turbopack's browser resolveAlias: Emscripten-built
// libraries (sql.js, zstd-codec, esbuild-wasm) reference Node builtins in
// their Node-only code paths. Those paths never execute in a browser, so
// the imports are aliased to this empty module for browser bundles only.
export default {};
