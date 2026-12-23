import {
    describe,
    it,
    expect
} from "vitest";

import { API_POLICIES } from
    "../src/core/api/api-policies";

import { CACHE_POLICIES } from
    "../src/core/api/cache/cache-policies";

describe("API policies", () => {
    it("uses a conservative request budget", () => {
        expect(
            API_POLICIES.REQUEST_LIMIT
        ).toBe(20);
    });

    it("uses a one-minute request window", () => {
        expect(
            API_POLICIES.REQUEST_WINDOW_MS
        ).toBe(60_000);
    });

    it("refreshes player data every 30 seconds", () => {
        expect(
            API_POLICIES.PLAYER_REFRESH_INTERVAL_MS
        ).toBe(30_000);
    });

    it("does not refresh faster than cache expiry", () => {
        expect(
            API_POLICIES.PLAYER_REFRESH_INTERVAL_MS
        ).toBeGreaterThanOrEqual(
            CACHE_POLICIES.PLAYER_BARS
        );
    });

    it("uses a longer initial retry delay", () => {
        expect(
            API_POLICIES.INITIAL_RETRY_DELAY_MS
        ).toBeGreaterThan(
            API_POLICIES.PLAYER_REFRESH_INTERVAL_MS
        );
    });

    it("caps retry delays at five minutes", () => {
        expect(
            API_POLICIES.MAX_RETRY_DELAY_MS
        ).toBe(300_000);
    });

    it("uses a fifteen-second network timeout", () => {
        expect(
            API_POLICIES.NETWORK_TIMEOUT_MS
        ).toBe(15_000);
    });

    it("keeps normal automatic refresh within budget", () => {
        const requestsPerWindow =
            Math.ceil(
                API_POLICIES.REQUEST_WINDOW_MS /
                API_POLICIES.PLAYER_REFRESH_INTERVAL_MS
            );

        expect(
            requestsPerWindow
        ).toBeLessThan(
            API_POLICIES.REQUEST_LIMIT
        );
    });
});