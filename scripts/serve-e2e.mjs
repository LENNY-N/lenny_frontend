import { build, preview } from "vite";

// Exercise the production bundle and CSP, including authenticated PDF blob previews.
await build();
await import("./finalize-build.mjs");
await preview({ preview: { host: "127.0.0.1", port: 4173, strictPort: true } });
