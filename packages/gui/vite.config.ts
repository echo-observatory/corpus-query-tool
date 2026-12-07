import react from "@vitejs/plugin-react-swc";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { join, normalize } from "node:path";
import { type Plugin, defineConfig } from "vite";

// The example release, built by "npm install" or "npm run build-example"
const DEV_RELEASE = join(import.meta.dirname, "../../.dev/release");

/**
 * In dev, serves what the GUI reads from the example release: its manifest
 * and its data. Not its own GUI files, which would hide the ones of Vite.
 */
function serveDevRelease(): Plugin {
  return {
    name: "serve-dev-release",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = normalize(decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname));
        if (path !== "/manifest.json" && !path.startsWith("/data/")) return next();

        const file = join(DEV_RELEASE, path);
        const found = await stat(file).then(
          (stats) => stats.isFile(),
          () => false,
        );
        if (!found) {
          response.statusCode = 404;
          response.end();
          return;
        }
        createReadStream(file).pipe(response);
      });
    },
  };
}

export default defineConfig({
  // Relative paths: a release folder works wherever it is hosted.
  base: "./",
  plugins: [react(), serveDevRelease()],
  // In a release, the data sits next to the GUI files.
  publicDir: false,
  build: {
    outDir: "build",
  },
});
