import react from "@vitejs/plugin-react-swc";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => ({
  // Relative paths: a release folder works wherever it is hosted.
  base: "./",
  plugins: [react()],
  // In dev, the GUI reads the data of the example release, built by
  // "npm install" or "npm run build-example". In a release, the data sits
  // next to the GUI files.
  publicDir: command === "serve" ? "../../.dev/release" : false,
  build: {
    outDir: "build",
  },
}));
