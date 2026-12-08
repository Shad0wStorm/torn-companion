// @vitest-environment jsdom

import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest";

import { clock } from
    "../src/core/time/clock";

import { createResourceTimers } from
    "../src/ui/components/resource-timers";

import { disposeComponent } from
    "../src/ui/components/component-lifecycle";

import type { PlayerResource } from
    "../src/types/torn-api";

const resource: PlayerResource = {
    current: 19,
    maximum: 61,

    regeneration: {
        increment: 1,
        intervalSeconds: 300,
        nextTickSeconds: 271,
        fullTimeSeconds: 12571
    }
};

beforeEach(() => {
    vi.useFakeTimers();

    vi.setSystemTime(100000);
});

afterEach(() => {
    clock.destroy();

    vi.clearAllTimers();

    vi.useRealTimers();
});

describe("Resource timers", () => {
    it("displays the next regeneration tick", () => {
        const element = createResourceTimers(
            resource,
            100000
        );

        expect(element.textContent)
            .toContain("+1 in 04:31");
    });

    it("displays the time until full", () => {
        const element = createResourceTimers(
            resource,
            100000
        );

        expect(element.textContent)
            .toContain("Full in 03:29:31");
    });

    it("updates countdowns locally", () => {
        const element = createResourceTimers(
            resource,
            100000
        );

        vi.advanceTimersByTime(1000);

        expect(element.textContent)
            .toContain("+1 in 04:30");
    });

    it("uses the original snapshot timestamp", () => {
        vi.setSystemTime(110000);

        const element = createResourceTimers(
            resource,
            100000
        );

        expect(element.textContent)
            .toContain("+1 in 04:21");
    });

    it("displays full resources without countdowns", () => {
        const element = createResourceTimers(
            {
                ...resource,
                current: 61
            },
            100000
        );

        expect(element.textContent)
            .toBe("Fully restored");

        expect(clock.subscriberCount)
            .toBe(0);
    });

    it("displays over-capacity resources", () => {
        const element = createResourceTimers(
            {
                ...resource,
                current: 205,
                maximum: 150
            },
            100000
        );

        expect(element.textContent)
            .toBe("55 above maximum");

        expect(clock.subscriberCount)
            .toBe(0);
    });

    it("hides unavailable timing information", () => {
        const element = createResourceTimers(
            {
                current: 19,
                maximum: 61
            },
            100000
        );

        expect(element.hidden).toBe(true);
    });

    it("removes both countdown subscriptions when disposed", () => {
        const element = createResourceTimers(
            resource,
            100000
        );

        expect(clock.subscriberCount)
            .toBe(2);

        disposeComponent(element);

        expect(clock.subscriberCount)
            .toBe(0);
    });

    it("does not accumulate subscriptions during replacement", () => {
        const container =
            document.createElement("div");

        for (let index = 0; index < 10; index++) {
            disposeComponent(container);

            container.replaceChildren(
                createResourceTimers(
                    resource,
                    100000
                )
            );

            expect(clock.subscriberCount)
                .toBe(2);
        }

        disposeComponent(container);

        expect(clock.subscriberCount)
            .toBe(0);
    });

    it("waits for an API update after the tick expires", () => {
        const element = createResourceTimers(
            resource,
            100000
        );

        vi.advanceTimersByTime(271000);

        expect(element.textContent)
            .toContain("Awaiting update");

        expect(clock.subscriberCount)
            .toBe(1);
    });
});