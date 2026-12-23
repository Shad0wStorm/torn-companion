import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest";

import { TornApiClient } from
    "../src/core/api/torn-api-client";

import { RateLimiter } from
    "../src/core/api/rate-limiter";

import { ApiError } from
    "../src/core/api/api-error";

import type { ApiTransport } from
    "../src/core/api/api-transport";

const FIRST_KEY = "1234567890abcdef";
const SECOND_KEY = "abcdef1234567890";

const validResponse = {
    bars: {
        energy: {
            current: 85,
            maximum: 150
        },
        nerve: {
            current: 42,
            maximum: 60
        },
        happy: {
            current: 4200,
            maximum: 4500
        },
        life: {
            current: 3200,
            maximum: 3200
        },
        chain: {
            id: 123,
            current: 87,
            max: 100
        }
    }
};

const USE_CACHE = {
    forceRefresh: false
};

function setup(
    rateLimiter = new RateLimiter()
) {
    let key: string | null = FIRST_KEY;
    let revision = 0;

    const transport = vi.fn<ApiTransport>();

    transport.mockResolvedValue({
        status: 200,
        body: JSON.stringify(validResponse)
    });

    const client = new TornApiClient(
        () => key,
        transport,
        rateLimiter,
        () => revision
    );

    return {
        client,
        transport,

        changeKey(value: string | null) {
            key = value;
            revision++;
            client.invalidateCredentials();
        },

        changeStoredKey(value: string | null) {
            key = value;
        }
    };
}

describe("Shared API response cache", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(
            new Date("2026-01-01T12:00:00Z")
        );
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("requests data when the cache is empty", async () => {
        const { client, transport } = setup();

        const result =
            await client.getPlayerBars(USE_CACHE);

        expect(result.bars.energy.current).toBe(85);
        expect(transport).toHaveBeenCalledTimes(1);
    });

    it("reuses cached player bars", async () => {
        const { client, transport } = setup();

        await client.getPlayerBars(USE_CACHE);
        await client.getPlayerBars(USE_CACHE);

        expect(transport).toHaveBeenCalledTimes(1);
    });

    it("shares cached bars with live chain", async () => {
        const { client, transport } = setup();

        await client.getPlayerBars(USE_CACHE);

        const result =
            await client.getPlayerChain(USE_CACHE);

        expect(result.chain.current).toBe(87);
        expect(transport).toHaveBeenCalledTimes(1);
    });

    it("shares cached chain data with player bars", async () => {
        const { client, transport } = setup();

        await client.getPlayerChain(USE_CACHE);

        const result =
            await client.getPlayerBars(USE_CACHE);

        expect(result.bars.energy.current).toBe(85);
        expect(transport).toHaveBeenCalledTimes(1);
    });

    it("preserves the original retrieval timestamp", async () => {
        const { client } = setup();

        const first =
            await client.getPlayerBars(USE_CACHE);

        vi.advanceTimersByTime(10_000);

        const second =
            await client.getPlayerChain(USE_CACHE);

        expect(second.fetchedAt)
            .toBe(first.fetchedAt);
    });

    it("reuses data before cache expiry", async () => {
        const { client, transport } = setup();

        await client.getPlayerBars(USE_CACHE);

        vi.advanceTimersByTime(29_999);

        await client.getPlayerBars(USE_CACHE);

        expect(transport).toHaveBeenCalledTimes(1);
    });

    it("refreshes expired data", async () => {
        const { client, transport } = setup();

        await client.getPlayerBars(USE_CACHE);

        vi.advanceTimersByTime(30_000);

        await client.getPlayerBars(USE_CACHE);

        expect(transport).toHaveBeenCalledTimes(2);
    });

    it("does not extend expiry when reading cached data", async () => {
        const { client, transport } = setup();

        await client.getPlayerBars(USE_CACHE);

        vi.advanceTimersByTime(20_000);

        await client.getPlayerBars(USE_CACHE);

        vi.advanceTimersByTime(10_000);

        await client.getPlayerBars(USE_CACHE);

        expect(transport).toHaveBeenCalledTimes(2);
    });

    it("allows explicit forced refresh", async () => {
        const { client, transport } = setup();

        await client.getPlayerBars(USE_CACHE);

        await client.getPlayerBars({
            forceRefresh: true
        });

        expect(transport).toHaveBeenCalledTimes(2);
    });

    it("preserves existing manual refresh behaviour", async () => {
        const { client, transport } = setup();

        await client.getPlayerBars();
        await client.getPlayerBars();

        expect(transport).toHaveBeenCalledTimes(2);
    });

    it("updates cached data after manual refresh", async () => {
        const { client, transport } = setup();

        await client.getPlayerBars(USE_CACHE);

        vi.advanceTimersByTime(1_000);

        const updatedResponse = {
            bars: {
                ...validResponse.bars,
                energy: {
                    current: 100,
                    maximum: 150
                }
            }
        };

        transport.mockResolvedValue({
            status: 200,
            body: JSON.stringify(updatedResponse)
        });

        await client.getPlayerBars();

        const result =
            await client.getPlayerBars(USE_CACHE);

        expect(result.bars.energy.current).toBe(100);
        expect(transport).toHaveBeenCalledTimes(2);
    });

    it("shares simultaneous cache misses", async () => {
        const { client, transport } = setup();

        await Promise.all([
            client.getPlayerBars(USE_CACHE),
            client.getPlayerChain(USE_CACHE)
        ]);

        expect(transport).toHaveBeenCalledTimes(1);
    });

    it("does not consume rate allowance on cache hits", async () => {
        const { client, transport } = setup(
            new RateLimiter(1)
        );

        await client.getPlayerBars(USE_CACHE);
        await client.getPlayerChain(USE_CACHE);
        await client.getPlayerBars(USE_CACHE);

        expect(transport).toHaveBeenCalledTimes(1);
    });

    it("does not cache failed API requests", async () => {
        const { client, transport } = setup();

        transport.mockRejectedValueOnce(
            new ApiError("API unavailable.")
        );

        await expect(
            client.getPlayerBars(USE_CACHE)
        ).rejects.toThrow("API unavailable.");

        await client.getPlayerBars(USE_CACHE);

        expect(transport).toHaveBeenCalledTimes(2);
    });

    it("does not cache malformed responses", async () => {
        const { client, transport } = setup();

        transport.mockResolvedValueOnce({
            status: 200,
            body: JSON.stringify({
                bars: {}
            })
        });

        await expect(
            client.getPlayerBars(USE_CACHE)
        ).rejects.toThrow();

        await client.getPlayerBars(USE_CACHE);

        expect(transport).toHaveBeenCalledTimes(2);
    });

    it("allows valid resources when chain data is missing", async () => {
        const { client, transport } = setup();

        transport.mockResolvedValueOnce({
            status: 200,
            body: JSON.stringify({
                bars: {
                    ...validResponse.bars,
                    chain: null
                }
            })
        });

        const result =
            await client.getPlayerBars(USE_CACHE);

        expect(result.bars.energy.current).toBe(85);

        await client.getPlayerBars(USE_CACHE);

        expect(transport).toHaveBeenCalledTimes(2);
    });

    it("clears cached data after credential replacement", async () => {
        const {
            client,
            transport,
            changeKey
        } = setup();

        await client.getPlayerBars(USE_CACHE);

        changeKey(SECOND_KEY);

        await client.getPlayerBars(USE_CACHE);

        expect(transport).toHaveBeenCalledTimes(2);

        expect(transport).toHaveBeenLastCalledWith(
            "https://api.torn.com/v2/user/bars",
            SECOND_KEY
        );
    });

    it("does not return cached data after key removal", async () => {
        const {
            client,
            transport,
            changeKey
        } = setup();

        await client.getPlayerBars(USE_CACHE);

        changeKey(null);

        await expect(
            client.getPlayerBars(USE_CACHE)
        ).rejects.toThrow(
            "No API key configured."
        );

        expect(transport).toHaveBeenCalledTimes(1);
    });

    it("detects direct credential replacement", async () => {
        const {
            client,
            transport,
            changeStoredKey
        } = setup();

        await client.getPlayerBars(USE_CACHE);

        changeStoredKey(SECOND_KEY);

        await client.getPlayerBars(USE_CACHE);

        expect(transport).toHaveBeenCalledTimes(2);
    });

    it("clears cached data when the same key is restored", async () => {
        const {
            client,
            transport,
            changeKey
        } = setup();

        await client.getPlayerBars(USE_CACHE);

        changeKey(null);
        changeKey(FIRST_KEY);

        await client.getPlayerBars(USE_CACHE);

        expect(transport).toHaveBeenCalledTimes(2);
    });
});