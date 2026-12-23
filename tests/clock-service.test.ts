import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest";

import { ClockService } from
    "../src/core/time/clock-service";

let clock: ClockService;

beforeEach(() => {
    vi.useFakeTimers();

    vi.setSystemTime(100000);

    clock = new ClockService();
});

afterEach(() => {
    clock.destroy();

    vi.clearAllTimers();

    vi.useRealTimers();
});

describe("ClockService", () => {
    it("does not start without subscribers", () => {
        expect(clock.isRunning).toBe(false);

        expect(clock.subscriberCount).toBe(0);
    });

    it("returns the current timestamp", () => {
        expect(
            clock.getCurrentTime()
        ).toBe(100000);
    });

    it("starts when a subscriber is added", () => {
        clock.subscribe(vi.fn());

        expect(clock.isRunning).toBe(true);
    });

    it("emits a tick every second", () => {
        const listener = vi.fn();

        clock.subscribe(listener);

        vi.advanceTimersByTime(3000);

        expect(listener)
            .toHaveBeenCalledTimes(3);
    });

    it("emits the current timestamp", () => {
        const listener = vi.fn();

        clock.subscribe(listener);

        vi.advanceTimersByTime(1000);

        expect(listener)
            .toHaveBeenCalledWith(101000);
    });

    it("supports multiple subscribers", () => {
        const first = vi.fn();

        const second = vi.fn();

        clock.subscribe(first);

        clock.subscribe(second);

        vi.advanceTimersByTime(1000);

        expect(first)
            .toHaveBeenCalledTimes(1);

        expect(second)
            .toHaveBeenCalledTimes(1);
    });

    it("uses only one interval", () => {
        clock.subscribe(vi.fn());

        clock.subscribe(vi.fn());

        clock.subscribe(vi.fn());

        expect(vi.getTimerCount()).toBe(1);
    });

    it("supports unsubscribing", () => {
        const listener = vi.fn();

        const unsubscribe =
            clock.subscribe(listener);

        unsubscribe();

        vi.advanceTimersByTime(3000);

        expect(listener)
            .not.toHaveBeenCalled();
    });

    it("stops when the last subscriber leaves", () => {
        const unsubscribe =
            clock.subscribe(vi.fn());

        unsubscribe();

        expect(clock.isRunning).toBe(false);

        expect(vi.getTimerCount()).toBe(0);
    });

    it("continues while subscribers remain", () => {
        const first =
            clock.subscribe(vi.fn());

        const second = vi.fn();

        clock.subscribe(second);

        first();

        vi.advanceTimersByTime(1000);

        expect(clock.isRunning).toBe(true);

        expect(second)
            .toHaveBeenCalledTimes(1);
    });

    it("restarts after being stopped", () => {
        const unsubscribe =
            clock.subscribe(vi.fn());

        unsubscribe();

        clock.subscribe(vi.fn());

        expect(clock.isRunning).toBe(true);

        expect(vi.getTimerCount()).toBe(1);
    });

    it("cleans up when destroyed", () => {
        clock.subscribe(vi.fn());

        clock.subscribe(vi.fn());

        clock.destroy();

        expect(clock.isRunning).toBe(false);

        expect(clock.subscriberCount).toBe(0);

        expect(vi.getTimerCount()).toBe(0);
    });

    it("supports independent subscriptions to the same listener", () => {
        const listener = vi.fn();

        const unsubscribe =
            clock.subscribe(listener);

        clock.subscribe(listener);

        unsubscribe();

        vi.advanceTimersByTime(1000);

        expect(listener)
            .toHaveBeenCalledTimes(1);

        expect(clock.subscriberCount).toBe(1);
    });

    it.each([
        0,
        -1,
        NaN,
        Infinity
    ])("rejects invalid intervals: %s", interval => {
        expect(() =>
            new ClockService(interval)
        ).toThrow("Invalid clock interval.");
    });
});