import { defineConfig } from "vite";
import webExtension from "@samrum/vite-plugin-web-extension";
import pkg from "./package.json";

export default defineConfig({
  plugins: [
    webExtension({
      manifest: {
        name: pkg.name,
        description: pkg.description,
        version: pkg.version,
        manifest_version: 3,
        action: {
          default_popup: "src/popup/index.html",
        },
        icons: {
          "16": "icons/icon-16.png",
          "48": "icons/icon-48.png",
          "128": "icons/icon-128.png",
        },
        background: {
          service_worker: "src/background/index.js",
          type: "module",
        },
        permissions: [],
      },
    }),
  ],
});

