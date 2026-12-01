import { describe, expect, it } from "vitest";

import {
    getTools,
    getToolById,
    getToolsByCategory
} from "../src/core/tool-registry";

describe("Tool Registry", () => {
    it("contains registered tools", () => {
        expect(getTools().length)
            .toBeGreaterThanOrEqual(2);
    });

    it("contains the chain calculator", () => {
        expect(getToolById("chain-calculator"))
            .toBeDefined();
    });

    it("contains the travel calculator", () => {
        expect(getToolById("travel-calculator"))
            .toBeDefined();
    });

    it("returns undefined for an unknown tool", () => {
        expect(getToolById("unknown-tool"))
            .toBeUndefined();
    });

    it("has unique tool identifiers", () => {
        const ids = getTools().map(tool => tool.id);

        expect(new Set(ids).size)
            .toBe(ids.length);
    });

    it("filters tools by category", () => {
        const calculators =
            getToolsByCategory("calculator");

        expect(calculators.length)
            .toBeGreaterThanOrEqual(2);

        expect(
            calculators.every(
                tool => tool.category === "calculator"
            )
        ).toBe(true);
    });

    it("returns a render function for every tool", () => {
        for (const tool of getTools()) {
            expect(typeof tool.render)
                .toBe("function");
        }
    });
});