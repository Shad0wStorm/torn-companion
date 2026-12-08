import {
    describe,
    it,
    expect
} from "vitest";

import { calculateCountdown } from
    "../src/modules/calculators/countdown-calculator";

describe("Countdown calculator", () => {
    it("calculates remaining seconds", () => {
        expect(
            calculateCountdown(15000, 10000)
        ).toEqual({
            remainingSeconds: 5,
            isComplete: false
        });
    });

    it("rounds partial seconds upwards", () => {
        expect(
            calculateCountdown(15500, 10000)
                .remainingSeconds
        ).toBe(6);
    });

    it("completes at the target timestamp", () => {
        expect(
            calculateCountdown(10000, 10000)
        ).toEqual({
            remainingSeconds: 0,
            isComplete: true
        });
    });

    it("does not return negative durations", () => {
        expect(
            calculateCountdown(10000, 15000)
        ).toEqual({
            remainingSeconds: 0,
            isComplete: true
        });
    });

    it("supports long durations", () => {
        expect(
            calculateCountdown(86400000, 0)
                .remainingSeconds
        ).toBe(86400);
    });

    it.each([
        -1,
        NaN,
        Infinity,
        -Infinity
    ])("rejects invalid target timestamps: %s", value => {
        expect(() =>
            calculateCountdown(value, 0)
        ).toThrow("Invalid countdown timestamps.");
    });

    it.each([
        -1,
        NaN,
        Infinity,
        -Infinity
    ])("rejects invalid current timestamps: %s", value => {
        expect(() =>
            calculateCountdown(10000, value)
        ).toThrow("Invalid countdown timestamps.");
    });
});