import { defineConfig, normalizePath } from "vite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
    generateModuleSelection,
    resolveProfileName
} from "./build/module-selection";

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
// @grant        GM_removeValueChangeListener
// @grant        GM_xmlhttpRequest
// @connect      api.torn.com
// @run-at       document-idle
// ==/UserScript==`;

export default defineConfig(({ mode }) => {

    const profileName = resolveProfileName(mode);

    const profilePath = resolve(
        "build-profiles",
        `${profileName}.json`
    );

    const profile: unknown = JSON.parse(
        readFileSync(profilePath, "utf8")
    );

    const selectedModuleSource =
        generateModuleSelection(profile);

    const selectionPath = normalizePath(
        resolve("src/modules/selected-modules.ts")
    );

    return {
        plugins: [
            {
                name: "torn-companion-build-profile",

                apply: "build",

                enforce: "pre",

                transform(_source, id) {
                    if (
                        normalizePath(id) !== selectionPath
                    ) {
                        return null;
                    }

                    return {
                        code: selectedModuleSource,
                        map: null
                    };
                }
            }
        ],

        build: {
            target: "es2025",

            minify: false,

            emptyOutDir: true,

            outDir: profileName === "full"
                ? "dist"
                : `dist-profiles/${profileName}`,

            lib: {
                entry: "src/main.ts",

                name: "TornCompanion",

                formats: ["iife"],

                fileName: () =>
                    "torn-companion.user.js"
            },

            rollupOptions: {
                output: {
                    banner: metadata
                }
            }
        }
    };
});