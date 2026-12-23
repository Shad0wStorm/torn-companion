import {
    describe,
    it,
    expect
} from "vitest";

import { formatDuration } from
    "../src/utils/formatters";

describe("Duration formatter", () => {
    it.each([
        [0, "00:00"],
        [9, "00:09"],
        [59, "00:59"],
        [60, "01:00"],
        [272, "04:32"],
        [3600, "01:00:00"],
        [7455, "02:04:15"],
        [86400, "1d 00:00:00"],
        [90061, "1d 01:01:01"],
        [172800, "2d 00:00:00"]
    ])("formats %s seconds as %s", (seconds, expected) => {
        expect(
            formatDuration(seconds)
        ).toBe(expected);
    });

    it("rounds down fractional seconds", () => {
        expect(
            formatDuration(9.9)
        ).toBe("00:09");
    });

    it.each([
        -1,
        NaN,
        Infinity
    ])("rejects invalid durations: %s", value => {
        expect(() =>
            formatDuration(value)
        ).toThrow("Invalid duration.");
    });
});