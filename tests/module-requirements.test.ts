import { describe, expect, it } from "vitest";

import {
    hasPlayerDataModules
} from "../src/core/module-requirements";

describe("Module Requirements", () => {

    it("requires no player data for an empty selection", () => {
        expect(hasPlayerDataModules([]))
            .toBe(false);
    });

    it("requires no player data for manual tools", () => {
        expect(hasPlayerDataModules([
            { requiresPlayerData: false }
        ])).toBe(false);
    });

    it("requires player data for live tools", () => {
        expect(hasPlayerDataModules([
            { requiresPlayerData: true }
        ])).toBe(true);
    });

    it("requires player data for mixed module selections", () => {
        expect(hasPlayerDataModules([
            { requiresPlayerData: false },
            { requiresPlayerData: true }
        ])).toBe(true);
    });

    it("detects player-data requirements in the full build", () => {
        expect(hasPlayerDataModules()).toBe(true);
    });
});