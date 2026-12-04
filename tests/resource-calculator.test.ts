import {
    describe,
    expect,
    it
} from "vitest";

import {
    calculateResourceProgress
} from "../src/modules/calculators/resource-calculator";

describe("Resource Calculator", () => {
    it("calculates a partially filled resource", () => {
        const result = calculateResourceProgress({
            current: 75,
            maximum: 150
        });

        expect(result.percentage).toBe(50);
        expect(result.progress).toBe(50);
        expect(result.remaining).toBe(75);
        expect(result.isFull).toBe(false);
    });

    it("handles an empty resource", () => {
        const result = calculateResourceProgress({
            current: 0,
            maximum: 150
        });

        expect(result.percentage).toBe(0);
        expect(result.remaining).toBe(150);
    });

    it("handles a full resource", () => {
        const result = calculateResourceProgress({
            current: 150,
            maximum: 150
        });

        expect(result.percentage).toBe(100);
        expect(result.remaining).toBe(0);
        expect(result.isFull).toBe(true);
        expect(result.isOverCapacity).toBe(false);
    });

    it("handles stacked energy", () => {
        const result = calculateResourceProgress({
            current: 1000,
            maximum: 150
        });

        expect(result.percentage)
            .toBeCloseTo(666.67, 2);

        expect(result.isOverCapacity).toBe(true);
        expect(result.isFull).toBe(true);
    });

    it("caps visual progress at 100 percent", () => {
        const result = calculateResourceProgress({
            current: 225,
            maximum: 150
        });

        expect(result.percentage).toBe(150);
        expect(result.progress).toBe(100);
    });

    it("prevents negative remaining capacity", () => {
        const result = calculateResourceProgress({
            current: 225,
            maximum: 150
        });

        expect(result.remaining).toBe(0);
    });

    it.each([
        { current: -1, maximum: 150 },
        { current: 50, maximum: 0 },
        { current: 50, maximum: -150 },
        { current: NaN, maximum: 150 },
        { current: Infinity, maximum: 150 },
        { current: 50, maximum: NaN },
        { current: 50, maximum: Infinity }
    ])("rejects invalid values %j", resource => {
        expect(() =>
            calculateResourceProgress(resource)
        ).toThrow("Invalid resource values.");
    });
});