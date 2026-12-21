import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    resolveAlias: {
      // Emscripten bundles (sql.js, zstd-codec) reference Node builtins only
      // in their Node code paths, which never run in a browser.
      fs: { browser: "./src/lib/empty-module.ts" },
      path: { browser: "./src/lib/empty-module.ts" },
      crypto: { browser: "./src/lib/empty-module.ts" },
      os: { browser: "./src/lib/empty-module.ts" },
      child_process: { browser: "./src/lib/empty-module.ts" },
      worker_threads: { browser: "./src/lib/empty-module.ts" },
      url: { browser: "./src/lib/empty-module.ts" },
      module: { browser: "./src/lib/empty-module.ts" },
    },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
