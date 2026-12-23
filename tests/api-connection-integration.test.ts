import {
    describe,
    expect,
    it,
    vi
} from "vitest";

import {
    TornApiClient
} from "../src/core/api/torn-api-client";

import {
    ApiConnectionService
} from "../src/core/api/api-connection-service";

import {
    RateLimiter
} from "../src/core/api/rate-limiter";

import {
    ApiError
} from "../src/core/api/api-error";

import type {
    ApiTransport
} from "../src/core/api/api-transport";

const TEST_KEY = "1234567890abcdef";

const OTHER_KEY = "abcdef1234567890";

const PLAYER_RESPONSE = {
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

const KEY_RESPONSE = {
    info: {
        user: {
            id: 1234567
        },
        access: {
            level: 1,
            type: "Custom"
        },
        selections: {
            user: ["bars"],
            key: ["info"]
        }
    }
};

function createResponse(
    body: unknown,
    status = 200
) {
    return {
        status,
        body: JSON.stringify(body)
    };
}

function setup(limit = 20) {
    let key: string | null = TEST_KEY;

    let revision = 0;

    let timestamp = 100000;

    const connection =
        new ApiConnectionService(
            true,
            () => timestamp
        );

    const transport = vi.fn<ApiTransport>()
        .mockResolvedValue(
            createResponse(PLAYER_RESPONSE)
        );

    const client = new TornApiClient(
        () => key,
        transport,
        new RateLimiter(limit),
        () => revision,
        connection
    );

    return {
        client,
        connection,
        transport,

        advanceTime(milliseconds: number) {
            timestamp += milliseconds;
        },

        replaceCredentials(
            value: string | null = OTHER_KEY
        ) {
            key = value;

            revision++;

            client.invalidateCredentials();

            connection.reset(value !== null);
        }
    };
}

describe("API connection request outcomes", () => {
    it("reports successful live API communication", async () => {
        const { client, connection } = setup();

        await client.getPlayerBars();

        expect(connection.getState())
            .toMatchObject({
                status: "connected",
                activeRequests: 0,
                lastSuccessAt: 100000,
                errorCode: null
            });
    });

    it("reports successful key verification", async () => {
        const {
            client,
            connection,
            transport
        } = setup();

        transport.mockResolvedValueOnce(
            createResponse(KEY_RESPONSE)
        );

        await client.verifyKey();

        expect(connection.getState().status)
            .toBe("connected");
    });

    it("reports initial network failures", async () => {
        const {
            client,
            connection,
            transport
        } = setup();

        transport.mockRejectedValueOnce(
            new ApiError("Network failure")
        );

        await expect(client.getPlayerBars())
            .rejects.toThrow("Network failure");

        expect(connection.getState())
            .toMatchObject({
                status: "connection-error",
                activeRequests: 0,
                lastFailureAt: 100000
            });
    });

    it.each([
        [2, "invalid-credentials"],
        [5, "rate-limited"],
        [9, "degraded"],
        [16, "degraded"]
    ])(
        "reports Torn API error %i as %s",
        async (code, status) => {
            const {
                client,
                connection,
                transport
            } = setup();

            transport.mockResolvedValueOnce(
                createResponse({
                    error: { code }
                })
            );

            await expect(client.getPlayerBars())
                .rejects.toThrow();

            expect(connection.getState())
                .toMatchObject({
                    status,
                    errorCode: code,
                    activeRequests: 0
                });
        }
    );

    it("reports malformed JSON as a connection failure", async () => {
        const {
            client,
            connection,
            transport
        } = setup();

        transport.mockResolvedValueOnce({
            status: 200,
            body: "Invalid JSON"
        });

        await expect(client.getPlayerBars())
            .rejects.toThrow(
                "Invalid response received from Torn."
            );

        expect(connection.getState().status)
            .toBe("connection-error");
    });

    it("reports unsuccessful HTTP responses", async () => {
        const {
            client,
            connection,
            transport
        } = setup();

        transport.mockResolvedValueOnce(
            createResponse({}, 503)
        );

        await expect(client.getPlayerBars())
            .rejects.toThrow(
                "HTTP request failed (503)."
            );

        expect(connection.getState().status)
            .toBe("connection-error");
    });

    it("separates connection health from player data validation", async () => {
        const {
            client,
            connection,
            transport
        } = setup();

        transport.mockResolvedValueOnce(
            createResponse({ bars: {} })
        );

        await expect(client.getPlayerBars())
            .rejects.toThrow();

        expect(connection.getState())
            .toMatchObject({
                status: "connected",
                activeRequests: 0
            });
    });

    it("recovers following successful communication", async () => {
        const {
            client,
            connection,
            transport,
            advanceTime
        } = setup();

        transport.mockResolvedValueOnce(
            createResponse({
                error: { code: 5 }
            })
        );

        await expect(client.getPlayerBars())
            .rejects.toThrow();

        advanceTime(60000);

        await client.getPlayerBars();

        expect(connection.getState())
            .toMatchObject({
                status: "connected",
                lastSuccessAt: 160000,
                lastFailureAt: 100000,
                errorCode: null
            });
    });
});

describe("API connection request coordination", () => {
    it("tracks deduplicated requests only once", async () => {
        const {
            client,
            connection,
            transport
        } = setup();

        const listener = vi.fn();

        connection.subscribe(listener);

        await Promise.all([
            client.getPlayerBars(),
            client.getPlayerChain()
        ]);

        expect(transport)
            .toHaveBeenCalledTimes(1);

        expect(listener)
            .toHaveBeenCalledTimes(2);

        expect(connection.getState())
            .toMatchObject({
                status: "connected",
                activeRequests: 0
            });
    });

    it("does not update connection state for cached responses", async () => {
        const {
            client,
            connection,
            transport,
            advanceTime
        } = setup();

        await client.getPlayerBars();

        const previous = connection.getState();

        const listener = vi.fn();

        connection.subscribe(listener);

        advanceTime(1000);

        await client.getPlayerChain({
            forceRefresh: false
        });

        expect(transport)
            .toHaveBeenCalledTimes(1);

        expect(listener)
            .not.toHaveBeenCalled();

        expect(connection.getState())
            .toEqual(previous);
    });

    it("tracks concurrent network requests independently", async () => {
        const {
            client,
            connection,
            transport
        } = setup();

        let resolvePlayer!: (
            response: Awaited<ReturnType<ApiTransport>>
        ) => void;

        let resolveKey!: (
            response: Awaited<ReturnType<ApiTransport>>
        ) => void;

        transport.mockImplementation(url => {
            if (url.endsWith("/key/info")) {
                return new Promise(resolve => {
                    resolveKey = resolve;
                });
            }

            return new Promise(resolve => {
                resolvePlayer = resolve;
            });
        });

        const player = client.getPlayerBars();

        const verification = client.verifyKey();

        await vi.waitFor(() => {
            expect(connection.getState().activeRequests)
                .toBe(2);

            expect(transport)
                .toHaveBeenCalledTimes(2);
        });

        resolvePlayer(
            createResponse(PLAYER_RESPONSE)
        );

        await player;

        expect(connection.getState())
            .toMatchObject({
                status: "connected",
                activeRequests: 1
            });

        resolveKey(
            createResponse(KEY_RESPONSE)
        );

        await verification;

        expect(connection.getState().activeRequests)
            .toBe(0);
    });

    it("distinguishes local rate limiting from Torn rate limiting", async () => {
        const {
            client,
            connection,
            transport
        } = setup(1);

        await client.getPlayerBars();

        const previous = connection.getState();

        await expect(client.getPlayerBars())
            .rejects.toThrow(
                "Companion request limit reached."
            );

        expect(transport)
            .toHaveBeenCalledTimes(1);

        expect(connection.getState()).toEqual({
            ...previous,
            status: "locally-rate-limited"
        });
    });
});

describe("API connection security integration", () => {
    it("ignores successful responses from replaced credentials", async () => {
        const {
            client,
            connection,
            transport,
            replaceCredentials
        } = setup();

        transport.mockImplementationOnce(async () => {
            replaceCredentials();

            return createResponse(PLAYER_RESPONSE);
        });

        await expect(client.getPlayerBars())
            .rejects.toThrow(
                "Credentials changed during the request."
            );

        expect(connection.getState())
            .toMatchObject({
                status: "not-verified",
                activeRequests: 0,
                lastSuccessAt: null,
                lastFailureAt: null
            });
    });

    it("ignores failed responses from replaced credentials", async () => {
        const {
            client,
            connection,
            transport,
            replaceCredentials
        } = setup();

        transport.mockImplementationOnce(async () => {
            replaceCredentials();

            throw new ApiError("Network failure");
        });

        await expect(client.getPlayerBars())
            .rejects.toThrow(
                "Credentials changed during the request."
            );

        expect(connection.getState())
            .toMatchObject({
                status: "not-verified",
                activeRequests: 0,
                lastFailureAt: null
            });
    });

    it("ignores responses following credential removal", async () => {
        const {
            client,
            connection,
            transport,
            replaceCredentials
        } = setup();

        transport.mockImplementationOnce(async () => {
            replaceCredentials(null);

            return createResponse(PLAYER_RESPONSE);
        });

        await expect(client.getPlayerBars())
            .rejects.toThrow();

        expect(connection.getState())
            .toMatchObject({
                status: "not-configured",
                activeRequests: 0,
                lastSuccessAt: null
            });
    });

    it("does not track requests rejected before authorisation", async () => {
        const {
            client,
            connection,
            transport
        } = setup();

        const previous = connection.getState();

        await expect(
            client.getPlayerBars({
                forceRefresh: true,
                canRequest: () => false
            })
        ).rejects.toThrow();

        expect(transport)
            .not.toHaveBeenCalled();

        expect(connection.getState())
            .toEqual(previous);
    });

    it("cancels tracking when automatic authorisation is revoked", async () => {
        const {
            client,
            connection,
            transport
        } = setup();

        let authorised = true;

        transport.mockImplementationOnce(async () => {
            authorised = false;

            return createResponse(PLAYER_RESPONSE);
        });

        await expect(
            client.getPlayerBars({
                forceRefresh: true,
                canRequest: () => authorised
            })
        ).rejects.toThrow(
            "Request authorisation is no longer valid."
        );

        expect(connection.getState())
            .toMatchObject({
                status: "not-verified",
                activeRequests: 0,
                lastSuccessAt: null,
                lastFailureAt: null
            });
    });

    it("does not report failures following authorisation revocation", async () => {
        const {
            client,
            connection,
            transport
        } = setup();

        let authorised = true;

        transport.mockImplementationOnce(async () => {
            authorised = false;

            throw new ApiError("Network failure");
        });

        await expect(
            client.getPlayerBars({
                forceRefresh: true,
                canRequest: () => authorised
            })
        ).rejects.toThrow();

        expect(connection.getState())
            .toMatchObject({
                status: "not-verified",
                activeRequests: 0,
                lastFailureAt: null
            });
    });
});