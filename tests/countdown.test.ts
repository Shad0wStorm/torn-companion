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

import { createCountdown } from
    "../src/ui/components/countdown";

import { disposeComponent } from
    "../src/ui/components/component-lifecycle";

beforeEach(() => {
    vi.useFakeTimers();

    vi.setSystemTime(100000);
});

afterEach(() => {
    clock.destroy();

    vi.clearAllTimers();

    vi.useRealTimers();
});

describe("Countdown component", () => {
    it("renders the initial duration", () => {
        const element = createCountdown({
            targetTimestamp: 105000
        });

        expect(element.textContent)
            .toBe("00:05");
    });

    it("supports a custom prefix", () => {
        const element = createCountdown({
            targetTimestamp: 105000,
            prefix: "+5 in "
        });

        expect(element.textContent)
            .toBe("+5 in 00:05");
    });

    it("updates every second", () => {
        const element = createCountdown({
            targetTimestamp: 105000
        });

        vi.advanceTimersByTime(2000);

        expect(element.textContent)
            .toBe("00:03");
    });

    it("displays a completion message", () => {
        const element = createCountdown({
            targetTimestamp: 102000
        });

        vi.advanceTimersByTime(2000);

        expect(element.textContent)
            .toBe("Complete");
    });

    it("supports custom completion messages", () => {
        const element = createCountdown({
            targetTimestamp: 102000,
            completedText: "Awaiting update"
        });

        vi.advanceTimersByTime(2000);

        expect(element.textContent)
            .toBe("Awaiting update");
    });

    it("stops subscribing after completion", () => {
        createCountdown({
            targetTimestamp: 102000
        });

        vi.advanceTimersByTime(2000);

        expect(clock.subscriberCount).toBe(0);

        expect(clock.isRunning).toBe(false);
    });

    it("does not subscribe expired countdowns", () => {
        const element = createCountdown({
            targetTimestamp: 99000
        });

        expect(element.textContent)
            .toBe("Complete");

        expect(clock.subscriberCount).toBe(0);
    });

    it("unsubscribes when disposed", () => {
        const element = createCountdown({
            targetTimestamp: 105000
        });

        disposeComponent(element);

        expect(clock.subscriberCount).toBe(0);
    });

    it("shares the clock across multiple countdowns", () => {
        createCountdown({
            targetTimestamp: 105000
        });

        createCountdown({
            targetTimestamp: 110000
        });

        expect(clock.subscriberCount).toBe(2);

        expect(vi.getTimerCount()).toBe(1);
    });

    it("keeps other countdowns running", () => {
        createCountdown({
            targetTimestamp: 102000
        });

        const second = createCountdown({
            targetTimestamp: 110000
        });

        vi.advanceTimersByTime(2000);

        expect(clock.subscriberCount).toBe(1);

        expect(second.textContent)
            .toBe("00:08");
    });
});