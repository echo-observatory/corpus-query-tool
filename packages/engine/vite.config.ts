import { defineConfig } from "vite";

// engine.js: the engine of a release, as one ES module that imports nothing.
// Mode B loads it alone from its cache, so its libraries are bundled in.
export default defineConfig({
  build: {
    outDir: "build",
    lib: {
      entry: "src/index.ts",
      formats: ["es"],
      fileName: () => "engine.js",
    },
  },
});
