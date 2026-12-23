import { describe, expect, it } from "vitest";

import {
    getModules,
    getTools,
    getToolById
} from "../src/core/tool-registry";

describe("Module Registry", () => {

    it("registers the existing gameplay modules", () => {
        const ids = getModules().map(module => module.id);

        expect(ids).toEqual(expect.arrayContaining([
            "player-dashboard",
            "chain-calculator",
            "travel-calculator"
        ]));
    });

    it("has unique module identifiers", () => {
        const ids = getModules().map(module => module.id);

        expect(new Set(ids).size).toBe(ids.length);
    });

    it("registers tools from every module", () => {
        for (const module of getModules()) {
            for (const tool of module.tools) {
                expect(getToolById(tool.id)).toBe(tool);
            }
        }
    });

    it("keeps settings available as a core tool", () => {
        expect(getToolById("settings")).toBeDefined();
    });

    it("preserves module registration order", () => {
        const expectedIds = [
            ...getModules().flatMap(module =>
                module.tools.map(tool => tool.id)
            ),
            "settings"
        ];

        expect(
            getTools().map(tool => tool.id)
        ).toEqual(expectedIds);
    });

    it("identifies modules requiring player data", () => {
        const ids = getModules()
            .filter(module => module.requiresPlayerData)
            .map(module => module.id);

        expect(ids).toContain("player-dashboard");
        expect(ids).toContain("chain-calculator");
        expect(ids).not.toContain("travel-calculator");
    });

    it("returns a separate module collection", () => {
        expect(getModules()).not.toBe(getModules());
    });

    it("registers the player overview through its module", () => {
        const dashboard = getModules().find(
            module => module.id === "player-dashboard"
        );

        expect(typeof dashboard?.renderHome)
            .toBe("function");
    });
});