import {
    describe,
    expect,
    it
} from "vitest";

import {
    parsePlayerChain
} from "../src/core/api/parsers/player-chain-parser";

describe("Player Chain Parser", () => {
    const validChain = {
        id: 12345,
        current: 87,
        max: 10000,
        timeout: 240,
        modifier: 1,
        cooldown: 0,
        start: 1234567890,
        end: 0
    };

    it("parses live chain information", () => {
        expect(
            parsePlayerChain({
                bars: {
                    chain: validChain
                }
            })
        ).toEqual({
            id: 12345,
            current: 87,
            maximum: 10000
        });
    });

    it("accepts an inactive chain", () => {
        expect(
            parsePlayerChain({
                bars: {
                    chain: {
                        id: 0,
                        current: 0,
                        max: 10000
                    }
                }
            })
        ).toEqual({
            id: 0,
            current: 0,
            maximum: 10000
        });
    });

    it("accepts zero chain capacity", () => {
        const result = parsePlayerChain({
            bars: {
                chain: {
                    id: 0,
                    current: 0,
                    max: 0
                }
            }
        });

        expect(result.maximum).toBe(0);
    });

    it("rejects missing bars information", () => {
        expect(() =>
            parsePlayerChain({})
        ).toThrow(
            "Unexpected player bars response."
        );
    });

    it("rejects missing chain information", () => {
        expect(() =>
            parsePlayerChain({
                bars: {}
            })
        ).toThrow(
            "Chain information is unavailable."
        );
    });

    it("rejects null chain information", () => {
        expect(() =>
            parsePlayerChain({
                bars: {
                    chain: null
                }
            })
        ).toThrow(
            "Chain information is unavailable."
        );
    });

    it.each([
        { id: -1 },
        { current: -1 },
        { max: -1 },
        { current: 1.5 },
        { current: NaN },
        { max: Infinity },
        { current: "87" },
        { id: null }
    ])("rejects invalid chain values %j", override => {
        expect(() =>
            parsePlayerChain({
                bars: {
                    chain: {
                        ...validChain,
                        ...override
                    }
                }
            })
        ).toThrow(
            "Invalid chain information."
        );
    });
});