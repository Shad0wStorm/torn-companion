// @vitest-environment jsdom

import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import {
    registerComponentCleanup,
    disposeComponent
} from "../src/ui/components/component-lifecycle";

describe("Component lifecycle", () => {
    it("executes registered cleanup", () => {
        const element =
            document.createElement("div");

        const cleanup = vi.fn();

        registerComponentCleanup(
            element,
            cleanup
        );

        disposeComponent(element);

        expect(cleanup)
            .toHaveBeenCalledTimes(1);
    });

    it("supports multiple cleanup functions", () => {
        const element =
            document.createElement("div");

        const first = vi.fn();
        const second = vi.fn();

        registerComponentCleanup(element, first);
        registerComponentCleanup(element, second);

        disposeComponent(element);

        expect(first).toHaveBeenCalledTimes(1);
        expect(second).toHaveBeenCalledTimes(1);
    });

    it("does not execute cleanup twice", () => {
        const element =
            document.createElement("div");

        const cleanup = vi.fn();

        registerComponentCleanup(element, cleanup);

        disposeComponent(element);
        disposeComponent(element);

        expect(cleanup).toHaveBeenCalledTimes(1);
    });

    it("cleans up nested components", () => {
        const parent =
            document.createElement("div");

        const child =
            document.createElement("section");

        parent.appendChild(child);

        const cleanup = vi.fn();

        registerComponentCleanup(child, cleanup);

        disposeComponent(parent);

        expect(cleanup).toHaveBeenCalledTimes(1);
    });

    it("disposes children before parents", () => {
        const parent =
            document.createElement("div");

        const child =
            document.createElement("div");

        parent.appendChild(child);

        const order: string[] = [];

        registerComponentCleanup(
            parent,
            () => order.push("parent")
        );

        registerComponentCleanup(
            child,
            () => order.push("child")
        );

        disposeComponent(parent);

        expect(order).toEqual([
            "child",
            "parent"
        ]);
    });

    it("does not dispose unrelated components", () => {
        const first =
            document.createElement("div");

        const second =
            document.createElement("div");

        const cleanup = vi.fn();

        registerComponentCleanup(second, cleanup);

        disposeComponent(first);

        expect(cleanup).not.toHaveBeenCalled();
    });

    it("continues after cleanup failure", () => {
        const element =
            document.createElement("div");

        const consoleSpy = vi
            .spyOn(console, "error")
            .mockImplementation(() => {});

        const cleanup = vi.fn();

        registerComponentCleanup(
            element,
            () => {
                throw new Error("Cleanup failed");
            }
        );

        registerComponentCleanup(
            element,
            cleanup
        );

        try {
            disposeComponent(element);

            expect(cleanup)
                .toHaveBeenCalledTimes(1);
        } finally {
            consoleSpy.mockRestore();
        }
    });

    it("supports components without cleanup", () => {
        const element =
            document.createElement("div");

        expect(() => {
            disposeComponent(element);
        }).not.toThrow();
    });
});