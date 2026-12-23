import {
    describe,
    it,
    expect
} from "vitest";

import {
    createApiConnectionState
} from "../src/core/api/api-connection-state";

import {
    classifyApiConnectionError
} from "../src/core/api/api-connection-error";

import {
    ApiError
} from "../src/core/api/api-error";

describe("API connection initial state", () => {
    it("initialises without configured credentials", () => {
        expect(
            createApiConnectionState(false)
        ).toEqual({
            status: "not-configured",
            activeRequests: 0,
            lastAttemptAt: null,
            lastSuccessAt: null,
            lastFailureAt: null,
            errorCode: null
        });
    });

    it("initialises configured credentials as unverified", () => {
        expect(
            createApiConnectionState(true)
        ).toEqual({
            status: "not-verified",
            activeRequests: 0,
            lastAttemptAt: null,
            lastSuccessAt: null,
            lastFailureAt: null,
            errorCode: null
        });
    });

    it("creates independent state objects", () => {
        const first = createApiConnectionState(true);

        const second = createApiConnectionState(true);

        first.activeRequests = 1;

        expect(second.activeRequests).toBe(0);
    });
});

describe("API connection error classification", () => {
    it.each([1, 2, 13, 18])(
        "classifies credential error %i",
        code => {
            expect(
                classifyApiConnectionError(
                    new ApiError("Test error", code),
                    false
                )
            ).toBe("invalid-credentials");
        }
    );

    it("classifies Torn API rate limiting", () => {
        expect(
            classifyApiConnectionError(
                new ApiError("Rate limited", 5),
                true
            )
        ).toBe("rate-limited");
    });

    it.each([8, 9, 10, 16])(
        "classifies degraded API error %i",
        code => {
            expect(
                classifyApiConnectionError(
                    new ApiError("Test error", code),
                    false
                )
            ).toBe("degraded");
        }
    );

    it("classifies an initial connection failure", () => {
        expect(
            classifyApiConnectionError(
                new Error("Connection failed"),
                false
            )
        ).toBe("connection-error");
    });

    it("classifies a failure after previous success", () => {
        expect(
            classifyApiConnectionError(
                new Error("Connection failed"),
                true
            )
        ).toBe("degraded");
    });

    it("handles unknown Torn API error codes", () => {
        expect(
            classifyApiConnectionError(
                new ApiError("Unknown error", 999),
                false
            )
        ).toBe("connection-error");
    });

    it("handles API errors without an error code", () => {
        expect(
            classifyApiConnectionError(
                new ApiError("Invalid response"),
                true
            )
        ).toBe("degraded");
    });
});