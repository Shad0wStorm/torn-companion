// @vitest-environment jsdom

import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import { ToolViewCache } from "../src/core/tool-view-cache";
import type { CompanionTool } from "../src/types/tools";

function createTool(
    id: string,
    requiresCredentials = false
): CompanionTool {
    return {
        id,
        name: id,
        description: "Test tool",
        icon: "",
        category: "utility",
        requiresCredentials,
        render: vi.fn(() =>
            document.createElement("div")
        )
    };
}

describe("ToolViewCache", () => {
    it("starts empty", () => {
        const cache = new ToolViewCache();

        expect(cache.size).toBe(0);
    });

    it("creates a tool view", () => {
        const cache = new ToolViewCache();
        const tool = createTool("test");

        const view = cache.get(tool);

        expect(view).toBeInstanceOf(HTMLElement);
        expect(cache.size).toBe(1);
    });

    it("reuses existing tool views", () => {
        const cache = new ToolViewCache();
        const tool = createTool("test");

        const first = cache.get(tool);
        const second = cache.get(tool);

        expect(first).toBe(second);
        expect(tool.render).toHaveBeenCalledTimes(1);
    });

    it("identifies cached tools", () => {
        const cache = new ToolViewCache();
        const tool = createTool("test");

        expect(cache.has(tool.id)).toBe(false);

        cache.get(tool);

        expect(cache.has(tool.id)).toBe(true);
    });

    it("invalidates individual tools", () => {
        const cache = new ToolViewCache();
        const tool = createTool("test");

        cache.get(tool);
        cache.invalidate(tool.id);

        expect(cache.has(tool.id)).toBe(false);
    });

    it("recreates invalidated tool views", () => {
        const cache = new ToolViewCache();
        const tool = createTool("test");

        const first = cache.get(tool);

        cache.invalidate(tool.id);

        const second = cache.get(tool);

        expect(first).not.toBe(second);
        expect(tool.render).toHaveBeenCalledTimes(2);
    });

    it("invalidates credential-dependent views", () => {
        const cache = new ToolViewCache();

        const dashboard = createTool(
            "dashboard",
            true
        );

        const chain = createTool(
            "chain",
            true
        );

        cache.get(dashboard);
        cache.get(chain);

        cache.invalidateCredentialViews();

        expect(cache.size).toBe(0);
    });

    it("preserves unrelated tool views", () => {
        const cache = new ToolViewCache();

        const dashboard = createTool(
            "dashboard",
            true
        );

        const travel = createTool("travel");

        cache.get(dashboard);

        const originalTravelView =
            cache.get(travel);

        cache.invalidateCredentialViews();

        expect(cache.has(dashboard.id)).toBe(false);
        expect(cache.has(travel.id)).toBe(true);

        expect(cache.get(travel))
            .toBe(originalTravelView);
    });

    it("clears all cached views", () => {
        const cache = new ToolViewCache();

        cache.get(createTool("first"));
        cache.get(createTool("second"));

        cache.clear();

        expect(cache.size).toBe(0);
    });

    it("handles invalidating an unknown tool", () => {
        const cache = new ToolViewCache();

        expect(() => {
            cache.invalidate("unknown");
        }).not.toThrow();
    });

    it("removes invalidated views from the DOM", () => {
        const cache = new ToolViewCache();
        const tool = createTool("test", true);

        const view = cache.get(tool);
        const parent = document.createElement("div");

        parent.appendChild(view);

        cache.invalidateCredentialViews();

        expect(parent.contains(view)).toBe(false);
    });

    it("preserves input values in unaffected tools", () => {
        const cache = new ToolViewCache();
        const tool = createTool("travel");

        const view = cache.get(tool);
        const input = document.createElement("input");

        input.value = "25000";

        view.appendChild(input);

        cache.invalidateCredentialViews();

        expect(
            cache.get(tool)
                .querySelector("input")?.value
        ).toBe("25000");
    });
});