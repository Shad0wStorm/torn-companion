// @vitest-environment jsdom

import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest";

import { createResourceBar } from
    "../src/ui/components/resource-bar";

import { disposeComponent } from
    "../src/ui/components/component-lifecycle";

import { requireElement } from
    "../src/utils/dom";

import { clock } from
    "../src/core/time/clock";

import type { PlayerResource } from
    "../src/types/torn-api";

const resource: PlayerResource = {
    current: 45,
    maximum: 150
};

let elements: HTMLElement[];

function setup(
    compact = false,
    value: PlayerResource = resource,
    fetchedAt?: number
) {
    const container = createResourceBar(
        "Energy",
        value,
        "energy",
        fetchedAt,
        compact
    );

    elements.push(container);

    return {
        container,

        heading: requireElement<HTMLElement>(
            container,
            ".tc-resource-heading"
        ),

        track: requireElement<HTMLElement>(
            container,
            ".tc-resource-track"
        ),

        fill: requireElement<HTMLElement>(
            container,
            ".tc-resource-fill"
        )
    };
}

beforeEach(() => {
    elements = [];

    vi.useFakeTimers();

    vi.setSystemTime(100000);
});

afterEach(() => {
    for (const element of elements) {
        disposeComponent(element);

        element.remove();
    }

    clock.destroy();

    vi.clearAllTimers();

    vi.useRealTimers();
});

describe("Resource bar presentation", () => {
    it("uses the detailed presentation by default", () => {
        const container = createResourceBar(
            "Energy",
            resource,
            "energy"
        );

        elements.push(container);

        expect(container.textContent)
            .toContain("30.0% full");
    });

    it("displays resource values in detailed mode", () => {
        const { heading } = setup();

        expect(heading.textContent)
            .toContain("45 / 150");

        expect(heading.textContent)
            .not.toContain("30.0%");
    });

    it("displays the percentage inline in compact mode", () => {
        const { heading } = setup(true);

        expect(heading.textContent)
            .toContain("45 / 150 (30.0%)");
    });

    it("removes the separate percentage line in compact mode", () => {
        const { container } = setup(true);

        expect(container.textContent)
            .not.toContain("30.0% full");

        expect(container.querySelector("small"))
            .toBeNull();
    });

    it("displays the correct progress width", () => {
        const { fill } = setup(true);

        expect(fill.style.width)
            .toBe("30%");
    });

    it("applies the resource colour class", () => {
        const { fill } = setup(true);

        expect(
            fill.classList.contains(
                "tc-resource-energy"
            )
        ).toBe(true);
    });

    it("displays fully restored resources", () => {
        const { heading, fill } = setup(
            true,
            {
                current: 150,
                maximum: 150
            }
        );

        expect(heading.textContent)
            .toContain("150 / 150 (100.0%)");

        expect(fill.style.width)
            .toBe("100%");
    });

    it("displays empty resources", () => {
        const { heading, fill } = setup(
            true,
            {
                current: 0,
                maximum: 150
            }
        );

        expect(heading.textContent)
            .toContain("0 / 150 (0.0%)");

        expect(fill.style.width)
            .toBe("0%");
    });
});

describe("Resource bar over-capacity presentation", () => {
    const overflowResource: PlayerResource = {
        current: 225,
        maximum: 150
    };

    it("retains the detailed over-capacity warning", () => {
        const { container } = setup(
            false,
            overflowResource
        );

        expect(container.textContent)
            .toContain("150.0% full");

        expect(container.textContent)
            .toContain("Over capacity");
    });

    it("retains the compact over-capacity warning", () => {
        const { container, heading } = setup(
            true,
            overflowResource
        );

        expect(heading.textContent)
            .toContain("225 / 150 (150.0%)");

        expect(container.textContent)
            .toContain("Over capacity");
    });

    it("caps the visual progress at 100 percent", () => {
        const { fill } = setup(
            true,
            overflowResource
        );

        expect(fill.style.width)
            .toBe("100%");
    });

    it("applies the overflow styling", () => {
        const { fill } = setup(
            true,
            overflowResource
        );

        expect(
            fill.classList.contains(
                "tc-resource-overflow"
            )
        ).toBe(true);
    });
});

describe("Resource bar accessibility", () => {
    it("provides an accessible progress bar", () => {
        const { track } = setup(true);

        expect(track.getAttribute("role"))
            .toBe("progressbar");

        expect(track.getAttribute("aria-label"))
            .toBe("Energy");

        expect(track.getAttribute("aria-valuemin"))
            .toBe("0");

        expect(track.getAttribute("aria-valuemax"))
            .toBe("150");

        expect(track.getAttribute("aria-valuenow"))
            .toBe("45");

        expect(track.getAttribute("aria-valuetext"))
            .toBe("45 of 150");
    });

    it("provides accessible over-capacity information", () => {
        const { track } = setup(
            true,
            {
                current: 225,
                maximum: 150
            }
        );

        expect(track.getAttribute("aria-valuenow"))
            .toBe("150");

        expect(track.getAttribute("aria-valuetext"))
            .toBe("225 of 150, over capacity");
    });
});

describe("Compact resource bar timers", () => {
    const regeneratingResource: PlayerResource = {
        current: 19,
        maximum: 61,

        regeneration: {
            increment: 1,
            intervalSeconds: 300,
            nextTickSeconds: 271,
            fullTimeSeconds: 12571
        }
    };

    it("retains regeneration countdowns", () => {
        const { container } = setup(
            true,
            regeneratingResource,
            100000
        );

        expect(container.textContent)
            .toContain("+1 in 04:31");

        expect(container.textContent)
            .toContain("Full in 03:29:31");
    });

    it("continues updating regeneration countdowns", () => {
        const { container } = setup(
            true,
            regeneratingResource,
            100000
        );

        vi.advanceTimersByTime(1000);

        expect(container.textContent)
            .toContain("+1 in 04:30");
    });

    it("cleans up countdown subscriptions on disposal", () => {
        const { container } = setup(
            true,
            regeneratingResource,
            100000
        );

        expect(clock.subscriberCount)
            .toBe(2);

        disposeComponent(container);

        expect(clock.subscriberCount)
            .toBe(0);
    });

    it("does not create countdown subscriptions without a timestamp", () => {
        setup(
            true,
            regeneratingResource
        );

        expect(clock.subscriberCount)
            .toBe(0);
    });
});