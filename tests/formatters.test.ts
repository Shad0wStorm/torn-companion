import { describe, expect, it } from "vitest";

import {
    formatCurrency,
    formatNumber,
    formatPercentage
} from "../src/utils/formatters";

describe("Formatters", () => {
    it("formats positive currency", () => {
        expect(formatCurrency(1015000))
            .toBe("$1,015,000");
    });

    it("formats negative currency", () => {
        expect(formatCurrency(-145000))
            .toBe("-$145,000");
    });

    it("formats zero currency", () => {
        expect(formatCurrency(0))
            .toBe("$0");
    });

    it("rounds currency to whole dollars", () => {
        expect(formatCurrency(338333.33))
            .toBe("$338,333");
    });

    it("formats large numbers", () => {
        expect(formatNumber(100000))
            .toBe("100,000");
    });

    it("formats small numbers", () => {
        expect(formatNumber(87))
            .toBe("87");
    });

    it("formats zero", () => {
        expect(formatNumber(0))
            .toBe("0");
    });

    it("formats percentages", () => {
        expect(formatPercentage(87))
            .toBe("87.0%");
    });

    it("rounds percentages", () => {
        expect(formatPercentage(87.456))
            .toBe("87.5%");
    });

    it("formats negative percentages", () => {
        expect(formatPercentage(-50))
            .toBe("-50.0%");
    });
});