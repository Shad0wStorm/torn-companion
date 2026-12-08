import {
    describe,
    expect,
    it
} from "vitest";

import {
    parsePlayerBars
} from "../src/core/api/parsers/player-bars-parser";

describe("Player Bars Parser", () => {
    const validResponse = {
        bars: {
            energy: {
                current: 125,
                maximum: 150,
                increment: 5,
                interval: 600,
                tick_time: 120,
                full_time: 2520
            },

            nerve: {
                current: 42,
                maximum: 60
            },

            happy: {
                current: 3850,
                maximum: 4500
            },

            life: {
                current: 2100,
                maximum: 2250
            },

            chain: {
                current: 87,
                max: 10000,
                timeout: 240
            }
        }
    };

    it("parses all four player resources", () => {
        expect(
            parsePlayerBars(validResponse)
        ).toEqual({
            energy: {
                current: 125,
                maximum: 150,
                regeneration: {
                    increment: 5,
                    intervalSeconds: 600,
                    nextTickSeconds: 120,
                    fullTimeSeconds: 2520
                }
            },

            nerve: {
                current: 42,
                maximum: 60
            },

            happy: {
                current: 3850,
                maximum: 4500
            },

            life: {
                current: 2100,
                maximum: 2250
            }
        });
    });

    it("ignores unused regeneration fields", () => {
        const result =
            parsePlayerBars(validResponse);

        expect(result.energy)
            .not.toHaveProperty("increment");

        expect(result.energy)
            .not.toHaveProperty("tick_time");
    });

    it("ignores unused chain information", () => {
        expect(
            parsePlayerBars(validResponse)
        ).not.toHaveProperty("chain");
    });

    it("accepts stacked energy", () => {
        const result = parsePlayerBars({
            bars: {
                ...validResponse.bars,

                energy: {
                    current: 1000,
                    maximum: 150
                }
            }
        });

        expect(result.energy.current)
            .toBe(1000);
    });

    it("accepts empty resources", () => {
        const result = parsePlayerBars({
            bars: {
                ...validResponse.bars,

                energy: {
                    current: 0,
                    maximum: 150
                }
            }
        });

        expect(result.energy.current)
            .toBe(0);
    });

    it("rejects missing bars information", () => {
        expect(() =>
            parsePlayerBars({})
        ).toThrow(
            "Unexpected player bars response."
        );
    });

    it("rejects missing resource information", () => {
        expect(() =>
            parsePlayerBars({
                bars: {
                    ...validResponse.bars,
                    energy: null
                }
            })
        ).toThrow(
            "Missing energy resource information."
        );
    });

    it.each([
        { current: -1, maximum: 150 },
        { current: 50, maximum: 0 },
        { current: 50, maximum: -150 },
        { current: "50", maximum: 150 },
        { current: 50, maximum: "150" },
        { current: NaN, maximum: 150 },
        { current: Infinity, maximum: 150 }
    ])("rejects invalid resource %j", resource => {
        expect(() =>
            parsePlayerBars({
                bars: {
                    ...validResponse.bars,
                    energy: resource
                }
            })
        ).toThrow(
            "Invalid energy resource information."
        );
    });

    it("parses resource regeneration information", () => {
        const resource = {
            current: 19,
            maximum: 61,
            increment: 1,
            interval: 300,
            tick_time: 271,
            full_time: 12571
        };

        const result = parsePlayerBars({
            bars: {
                energy: resource,
                nerve: resource,
                happy: resource,
                life: resource
            }
        });

        expect(result.nerve).toEqual({
            current: 19,
            maximum: 61,
            regeneration: {
                increment: 1,
                intervalSeconds: 300,
                nextTickSeconds: 271,
                fullTimeSeconds: 12571
            }
        });
    });

    it("preserves resources with invalid regeneration information", () => {
        const resource = {
            current: 19,
            maximum: 61,
            increment: 1,
            interval: 300,
            tick_time: -1,
            full_time: 12571
        };

        const result = parsePlayerBars({
            bars: {
                energy: resource,
                nerve: resource,
                happy: resource,
                life: resource
            }
        });

        expect(result.nerve).toEqual({
            current: 19,
            maximum: 61
        });
    });

    it("accepts zero full time for full resources", () => {
        const resource = {
            current: 150,
            maximum: 150,
            increment: 5,
            interval: 600,
            tick_time: 271,
            full_time: 0
        };

        const result = parsePlayerBars({
            bars: {
                energy: resource,
                nerve: resource,
                happy: resource,
                life: resource
            }
        });

        expect(
            result.energy.regeneration?.fullTimeSeconds
        ).toBe(0);
    });
});