import { describe, expect, it } from 'vitest';
import {
    calculateChain
} from "../src/modules/calculators/chain-calculator";

describe("Chain Calculator", () => {
    it("calculates the first chain milestone", () => {
        const result = calculateChain(0);

        expect(result.nextMilestone).toBe(10);
        expect(result.hitsRemaining).toBe(10);
        expect(result.bonusRespect).toBe(10);
    });

    it("calculates remaining hits", () => {
        const result = calculateChain(87);

        expect(result.nextMilestone).toBe(100);
        expect(result.hitsRemaining).toBe(13);
        expect(result.bonusRespect).toBe(80);
        expect(result.progress).toBe(87);
    });

    it("moves to the next milestone", () => {
        const result = calculateChain(100);

        expect(result.nextMilestone).toBe(250);
        expect(result.hitsRemaining).toBe(150);
        expect(result.bonusRespect).toBe(160);
    });

    it("handles the maximum chain", () => {
        const result = calculateChain(100000);

        expect(result.isComplete).toBe(true);
        expect(result.nextMilestone).toBeNull();
        expect(result.hitsRemaining).toBe(0);
    });

    it.each([
        -1,
        1.5,
        NaN,
        Infinity,
        100001
    ])("rejects invalid chain count: %s", value => {
        expect(() => calculateChain(value))
            .toThrow(RangeError);
    });
})