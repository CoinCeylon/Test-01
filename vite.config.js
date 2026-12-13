import { defineConfig } from "vite";
import { nodePolyfills } from "vite-plugin-node-polyfills";

// The public Koios server does not allow browsers on other sites to call it directly (CORS),
// so the dev server forwards "/koios/..." to Koios for us. See the "Verify" step in the README.
const koiosProxy = {
  "/koios": {
    target: "https://preprod.koios.rest",
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/koios/, "/api/v1"),
  },
};

export default defineConfig({
  // Cardano libraries expect some Node built-ins (Buffer, crypto, events...) in the browser.
  plugins: [nodePolyfills({ globals: { Buffer: true, global: true, process: true } })],
  server: { port: 5173, proxy: koiosProxy },
  preview: { proxy: koiosProxy },
  build: { target: "es2022", chunkSizeWarningLimit: 3000 },
});
