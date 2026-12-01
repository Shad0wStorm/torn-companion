import { describe, expect, it } from "vitest";
import {
    calculateTravelProfit
} from "../src/modules/calculators/travel-calculator";

describe("Travel Calculator", () => {
    const validInput = {
        purchasePrice: 10000,
        sellingPrice: 45000,
        quantity: 29,
        travelMinutes: 180
    };

    it("calculates the total investment", () => {
        const result = calculateTravelProfit(validInput);

        expect(result.investment).toBe(290000);
    });

    it("calculates the total revenue", () => {
        const result = calculateTravelProfit(validInput);

        expect(result.revenue).toBe(1305000);
    });

    it("calculates the total profit", () => {
        const result = calculateTravelProfit(validInput);

        expect(result.profit).toBe(1015000);
    });

    it("calculates profit per item", () => {
        const result = calculateTravelProfit(validInput);

        expect(result.profitPerItem).toBe(35000);
    });

    it("calculates profit per hour", () => {
        const result = calculateTravelProfit(validInput);

        expect(result.profitPerHour)
            .toBeCloseTo(338333.33, 2);
    });

    it("calculates return on investment", () => {
        const result = calculateTravelProfit(validInput);

        expect(result.returnOnInvestment).toBe(350);
    });

    it("handles a loss", () => {
        const result = calculateTravelProfit({
            ...validInput,
            sellingPrice: 5000
        });

        expect(result.profit).toBe(-145000);
        expect(result.returnOnInvestment).toBe(-50);
    });

    it("handles breaking even", () => {
        const result = calculateTravelProfit({
            ...validInput,
            sellingPrice: 10000
        });

        expect(result.profit).toBe(0);
        expect(result.returnOnInvestment).toBe(0);
    });

    it("handles zero purchase cost", () => {
        const result = calculateTravelProfit({
            ...validInput,
            purchasePrice: 0
        });

        expect(result.investment).toBe(0);
        expect(result.returnOnInvestment).toBeNull();
    });

    it.each([
        { purchasePrice: -1 },
        { sellingPrice: -1 },
        { quantity: 0 },
        { quantity: -1 },
        { quantity: 1.5 },
        { travelMinutes: 0 },
        { travelMinutes: -1 },
        { purchasePrice: NaN },
        { sellingPrice: Infinity }
    ])("rejects invalid input: %o", invalidInput => {
        expect(() => calculateTravelProfit({
            ...validInput,
            ...invalidInput
        })).toThrow(RangeError);
    });
});