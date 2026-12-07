import { defineConfig } from 'vite';

const metadata = `// ==UserScript==
// @name         Torn Companion
// @namespace    torn-companion
// @version      0.0.1
// @description  A modular companion for Torn.
// @author       Shad0w0fFate
// @match        https://www.torn.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_addValueChangeListener
// @grant        GM_removeValueCahngeListener
// @grant        GM_xmlhttpRequest
// @connect      api.torn.com
// @run-at       document-idle
// ==/UserScript==`

export default defineConfig({
    build: {
        target: "es2025",
        minify: false,
        emptyOutDir: true,
        lib: {
            entry: "src/main.ts",
            name: "TornCompanion",
            formats: ["iife"],
            fileName: () => "torn-companion.user.js"
        },
        rollupOptions: {
            output: {
                banner: metadata
            }
        }
    }
});