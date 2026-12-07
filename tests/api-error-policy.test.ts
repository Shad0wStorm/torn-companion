import {
    describe,
    it,
    expect
} from "vitest";

import { ApiError } from
    "../src/core/api/api-error";

import { getApiErrorAction } from
    "../src/core/api/api-error-policy";

describe("API error policy", () => {
    it.each([
        1,
        2,
        10,
        13,
        16,
        18
    ])(
        "stops automatic requests for error %i",
        code => {
            const error = new ApiError(
                "API error",
                code
            );

            expect(
                getApiErrorAction(error)
            ).toBe("stop");
        }
    );

    it.each([
        5,
        8,
        9
    ])(
        "backs off for API error %i",
        code => {
            const error = new ApiError(
                "API error",
                code
            );

            expect(
                getApiErrorAction(error)
            ).toBe("backoff");
        }
    );

    it("stops for unknown API error codes", () => {
        const error = new ApiError(
            "Unknown API error",
            999
        );

        expect(
            getApiErrorAction(error)
        ).toBe("stop");
    });

    it("stops for unclassified API errors", () => {
        const error = new ApiError(
            "Unable to retrieve data."
        );

        expect(
            getApiErrorAction(error)
        ).toBe("stop");
    });

    it("stops for unexpected application errors", () => {
        expect(
            getApiErrorAction(
                new Error("Unexpected error")
            )
        ).toBe("stop");
    });

    it("stops for non-error values", () => {
        expect(
            getApiErrorAction(null)
        ).toBe("stop");
    });
});