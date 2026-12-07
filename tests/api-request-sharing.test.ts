import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import { TornApiClient } from "../src/core/api/torn-api-client";
import { RateLimiter } from "../src/core/api/rate-limiter";
import { ApiError } from "../src/core/api/api-error";

import type {
    ApiTransport,
    TransportResponse
} from "../src/core/api/api-transport";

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

function createResponse(): TransportResponse {
    return {
        status: 200,
        body: JSON.stringify(validResponse)
    };
}

function setup(
    rateLimiter = new RateLimiter()
) {
    let key: string | null = FIRST_KEY;
    let revision = 0;

    const transport = vi.fn<ApiTransport>();

    transport.mockResolvedValue(
        createResponse()
    );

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
        },

        changeStoredKey(value: string | null) {
            key = value;
        }
    };
}

describe("Shared API requests", () => {
    it("shares simultaneous player bars requests", async () => {
        const { client, transport } = setup();

        const results = await Promise.all([
            client.getPlayerBars(),
            client.getPlayerBars()
        ]);

        expect(transport).toHaveBeenCalledTimes(1);

        expect(results[0].bars)
            .toEqual(results[1].bars);
    });

    it("shares player dashboard and chain requests", async () => {
        const { client, transport } = setup();

        const [bars, chain] = await Promise.all([
            client.getPlayerBars(),
            client.getPlayerChain()
        ]);

        expect(transport).toHaveBeenCalledTimes(1);

        expect(bars.bars.energy.current).toBe(85);
        expect(chain.chain.current).toBe(87);
    });

    it("shares multiple simultaneous requests", async () => {
        const { client, transport } = setup();

        await Promise.all([
            client.getPlayerBars(),
            client.getPlayerChain(),
            client.getPlayerBars(),
            client.getPlayerChain(),
            client.getPlayerBars()
        ]);

        expect(transport).toHaveBeenCalledTimes(1);
    });

    it("allows separate requests after completion", async () => {
        const { client, transport } = setup();

        await client.getPlayerBars();
        await client.getPlayerChain();

        expect(transport).toHaveBeenCalledTimes(2);
    });

    it("keeps different endpoints independent", async () => {
        const { client, transport } = setup();

        await Promise.allSettled([
            client.getPlayerBars(),
            client.verifyKey()
        ]);

        expect(transport).toHaveBeenCalledTimes(2);

        expect(transport).toHaveBeenCalledWith(
            "https://api.torn.com/v2/user/bars",
            FIRST_KEY
        );

        expect(transport).toHaveBeenCalledWith(
            "https://api.torn.com/v2/key/info",
            FIRST_KEY
        );
    });

    it("only consumes one rate limit allowance", async () => {
        const { client, transport } = setup(
            new RateLimiter(1)
        );

        await Promise.all([
            client.getPlayerBars(),
            client.getPlayerChain()
        ]);

        expect(transport).toHaveBeenCalledTimes(1);

        await expect(
            client.getPlayerBars()
        ).rejects.toThrow(
            "Companion request limit reached."
        );
    });

    it("shares API errors between requesting features", async () => {
        const { client, transport } = setup();

        transport.mockRejectedValue(
            new ApiError("API unavailable.")
        );

        const results = await Promise.allSettled([
            client.getPlayerBars(),
            client.getPlayerChain()
        ]);

        expect(transport).toHaveBeenCalledTimes(1);

        expect(results).toEqual([
            {
                status: "rejected",
                reason: expect.objectContaining({
                    message: "API unavailable."
                })
            },
            {
                status: "rejected",
                reason: expect.objectContaining({
                    message: "API unavailable."
                })
            }
        ]);
    });

    it("allows retrying a failed shared request", async () => {
        const { client, transport } = setup();

        transport.mockRejectedValueOnce(
            new ApiError("API unavailable.")
        );

        await expect(
            client.getPlayerBars()
        ).rejects.toThrow("API unavailable.");

        const result = await client.getPlayerBars();

        expect(result.bars.energy.current).toBe(85);

        expect(transport).toHaveBeenCalledTimes(2);
    });

    it("does not request data without credentials", async () => {
        const {
            client,
            transport,
            changeKey
        } = setup();

        changeKey(null);

        await expect(
            client.getPlayerBars()
        ).rejects.toThrow("No API key configured.");

        expect(transport).not.toHaveBeenCalled();
    });

    it("does not share requests across credential changes", async () => {
        const {
            client,
            transport,
            changeKey
        } = setup();

        let resolveOldResponse!:
            (response: TransportResponse) => void;

        transport.mockReturnValueOnce(
            new Promise<TransportResponse>(resolve => {
                resolveOldResponse = resolve;
            })
        );

        const oldRequest = client.getPlayerBars();

        const oldOutcome = oldRequest.then(
            value => ({
                status: "fulfilled" as const,
                value
            }),
            error => ({
                status: "rejected" as const,
                error
            })
        );

        try {
            await vi.waitFor(() => {
                expect(transport)
                    .toHaveBeenCalledTimes(1);
            });

            changeKey(SECOND_KEY);

            const newRequest = client.getPlayerChain();

            const newOutcome = newRequest.then(
                value => ({
                    status: "fulfilled" as const,
                    value
                }),
                error => ({
                    status: "rejected" as const,
                    error
                })
            );

            await vi.waitFor(() => {
                expect(transport)
                    .toHaveBeenCalledTimes(2);
            });

            expect(transport).toHaveBeenLastCalledWith(
                "https://api.torn.com/v2/user/bars",
                SECOND_KEY
            );

            expect(await newOutcome).toMatchObject({
                status: "fulfilled",
                value: {
                    chain: {
                        current: 87
                    }
                }
            });
        } finally {
            resolveOldResponse(createResponse());
        }

        expect(await oldOutcome).toMatchObject({
            status: "rejected",
            error: {
                message:
                    "Credentials changed during the request. Refresh again."
            }
        });
    });

    it("rejects queued requests after credential changes", async () => {
        const {
            client,
            transport,
            changeKey
        } = setup();

        const request = client.getPlayerBars();

        changeKey(SECOND_KEY);

        await expect(request).rejects.toThrow(
            "Credentials changed during the request."
        );

        expect(transport).not.toHaveBeenCalled();
    });

    it("detects direct key replacement without revision changes", async () => {
        const {
            client,
            transport,
            changeStoredKey
        } = setup();

        const oldRequest = client.getPlayerBars();

        const oldOutcome = oldRequest.then(
            value => ({
                status: "fulfilled" as const,
                value
            }),
            error => ({
                status: "rejected" as const,
                error
            })
        );

        changeStoredKey(SECOND_KEY);

        const newRequest = client.getPlayerBars();

        const results = await Promise.allSettled([
            oldOutcome,
            newRequest
        ]);

        expect(results[0]).toMatchObject({
            status: "fulfilled",
            value: {
                status: "rejected",
                error: {
                    message:
                        "Credentials changed during the request. Refresh again."
                }
            }
        });

        expect(results[1]).toMatchObject({
            status: "fulfilled",
            value: {
                bars: {
                    energy: {
                        current: 85
                    }
                }
            }
        });

        expect(transport).toHaveBeenCalledTimes(1);

        expect(transport).toHaveBeenCalledWith(
            "https://api.torn.com/v2/user/bars",
            SECOND_KEY
        );
    });
});