import { describe, expect, it } from "vitest";

import {
    MODULE_CATALOGUE,
    resolveProfileName,
    resolveModuleSelection,
    generateModuleSelection
} from "../build/module-selection";

import {
    selectedModules
} from "../src/modules/selected-modules";

describe("Build Profiles", () => {

    it.each([
        ["production", "full"],
        ["development", "full"],
        ["test", "full"],
        ["full", "full"],
        ["lite", "lite"],
        ["custom", "custom"]
    ])("resolves mode %s to profile %s", (mode, expected) => {
        expect(resolveProfileName(mode)).toBe(expected);
    });

    it("rejects unknown build profiles", () => {
        expect(() =>
            resolveProfileName("unknown")
        ).toThrow("Unknown build profile");
    });

    it("selects all available modules", () => {
        expect(
            resolveModuleSelection({
                modules: "all"
            })
        ).toEqual([...MODULE_CATALOGUE]);
    });

    it("selects only requested modules", () => {
        const result = resolveModuleSelection({
            modules: ["travel-calculator"]
        });

        expect(result.map(module => module.id))
            .toEqual(["travel-calculator"]);
    });

    it("preserves the requested module order", () => {
        const result = resolveModuleSelection({
            modules: [
                "travel-calculator",
                "player-dashboard"
            ]
        });

        expect(result.map(module => module.id))
            .toEqual([
                "travel-calculator",
                "player-dashboard"
            ]);
    });

    it("supports a core-only build", () => {
        expect(
            resolveModuleSelection({
                modules: []
            })
        ).toEqual([]);
    });

    it.each([
        null,
        {},
        { modules: true },
        { modules: "invalid" },
        { modules: [123] },
        { modules: ["unknown-module"] },
        {
            modules: [
                "travel-calculator",
                "travel-calculator"
            ]
        }
    ])("rejects invalid profiles: %o", profile => {
        expect(() =>
            resolveModuleSelection(profile)
        ).toThrow();
    });

    it("generates imports for selected modules only", () => {
        const source = generateModuleSelection({
            modules: ["travel-calculator"]
        });

        expect(source).toContain(
            'from "./travel-calculator"'
        );

        expect(source).not.toContain(
            'from "./player-dashboard"'
        );

        expect(source).not.toContain(
            'from "./chain-calculator"'
        );

        expect(source).toContain(
            "export const selectedModules = [module0];"
        );
    });

    it("generates an empty selection for core-only builds", () => {
        const source = generateModuleSelection({
            modules: []
        });

        expect(source.trim()).toBe(
            "export const selectedModules = [];"
        );
    });

    it("keeps the full-build catalogue aligned with default modules", () => {
        expect(
            MODULE_CATALOGUE.map(module => module.id)
        ).toEqual(
            selectedModules.map(module => module.id)
        );
    });
});