// Minimal ambient declarations for the Node.js built-ins this server uses,
// so the package builds with TypeScript as its only dev dependency and
// no @types/node install.
/* eslint-disable @typescript-eslint/no-explicit-any */

declare module "node:crypto" {
  export const createHash: (algorithm: string) => {
    update: (data: string, encoding: string) => {
      digest: (encoding: string) => string;
    };
  };
  export const randomUUID: () => string;
}

declare module "node:readline" {
  export const createInterface: (options: {
    input: unknown;
    terminal: boolean;
  }) => {
    on: (event: "line", listener: (line: string) => void) => void;
  };
}

declare const process: {
  stdin: unknown;
  stdout: { write: (chunk: string) => void };
};
