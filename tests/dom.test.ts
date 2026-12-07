// @vitest-environment jsdom

import { describe, it, expect, beforeEach } from "vitest";
import { requireElement } from "../src/utils/dom";

describe("requireElement", () => {
    let container: HTMLDivElement;

    beforeEach(() => {
        container = document.createElement("div");

        container.innerHTML = `
            <div data-status>Ready</div>
            <button data-action="refresh">
                Refresh
            </button>
            <input id="quantity" value="10" />
        `;
    });

    it("returns an existing element", () => {
        const element = requireElement(
            container,
            "[data-status]"
        );

        expect(element).not.toBeNull();
    });

    it("returns the correct element content", () => {
        const element = requireElement(
            container,
            "[data-status]"
        );

        expect(element.textContent).toBe("Ready");
    });

    it("returns a button element", () => {
        const button = requireElement<HTMLButtonElement>(
            container,
            '[data-action="refresh"]'
        );

        expect(button).toBeInstanceOf(HTMLButtonElement);
    });

    it("returns an input element", () => {
        const input = requireElement<HTMLInputElement>(
            container,
            "#quantity"
        );

        expect(input.value).toBe("10");
    });

    it("throws when an element is missing", () => {
        expect(() => {
            requireElement(container, "#missing");
        }).toThrow(
            "Required DOM element not found: #missing"
        );
    });

    it("detects an incorrect data attribute", () => {
        container.innerHTML = `
            <div data-chain=status></div>
        `;

        expect(() => {
            requireElement(
                container,
                "[data-chain-status]"
            );
        }).toThrow(
            "Required DOM element not found: [data-chain-status]"
        );
    });

    it("restricts queries to the supplied container", () => {
        const outside = document.createElement("div");

        outside.id = "outside-element";

        document.body.appendChild(outside);

        try {
            expect(() => {
                requireElement(
                    container,
                    "#outside-element"
                );
            }).toThrow();
        } finally {
            outside.remove();
        }
    });

    it("returns the first matching element", () => {
        container.innerHTML = `
            <div class="item">First</div>
            <div class="item">Second</div>
        `;

        const element = requireElement(
            container,
            ".item"
        );

        expect(element.textContent).toBe("First");
    });

    it("returns a reference to the original element", () => {
        const element = requireElement(
            container,
            "[data-status]"
        );

        element.textContent = "Updated";

        expect(
            container.querySelector("[data-status]")
                ?.textContent
        ).toBe("Updated");
    });
});