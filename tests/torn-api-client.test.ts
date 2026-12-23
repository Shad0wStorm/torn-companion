import { describe, expect, it, vi } from "vitest";

import { TornApiClient } from "../src/core/api/torn-api-client";
import { ApiError } from "../src/core/api/api-error";
import { RateLimiter } from "../src/core/api/rate-limiter";
import { ApiTransport } from "../src/core/api/api-transport";

describe("Torn API Client", () => {
    const testKey = "1234567890abcdef";

    const validKeyResponse = {
        info: {
            selections: {
                company: [],
                faction: [],
                market: [],
                property: [],
                torn: [],
                user: [
                    "basic",
                    "bars",
                    "cooldowns"
                ],
                racing: [],
                forum: [],
                key: ["info"]
            },

            user: {
                faction_id: 12345,
                company_id: 67890,
                id: 1234567
            },

            access: {
                level: 1,
                type: "Custom",
                sensitive_data: false,
                legacy_permissions: false,
                faction: false,
                company: false,

                log: {
                    custom_permissions: false,
                    available: []
                }
            }
        }
    };

    function createClient(
        body: unknown,
        status = 200
    ) {
        const transport = vi.fn<ApiTransport>()
            .mockResolvedValue({
                status,
                body: JSON.stringify(body)
            });

        const client = new TornApiClient(
            () => testKey,
            transport
        );

        return { client, transport };
    }

    it("rejects requests with an API key", async () => {
        const transport = vi.fn<ApiTransport>();

        const client = new TornApiClient(
            () => null,
            transport
        );

        await expect(client.verifyKey())
            .rejects.toThrow("No API key configured.");

        expect(transport).not.toHaveBeenCalled();
    });

    it("uses the correct API endpoint", async () => {
        const { client, transport } = createClient({
            error: { code: 2 }
        });

        await expect(client.verifyKey())
            .rejects.toThrow();

        expect(transport).toHaveBeenCalledWith(
            "https://api.torn.com/v2/key/info",
            testKey
        );
    });

    it("does not include the key in the url", async () => {
        const { client, transport } = createClient({
            error: { code: 2 }
        });

        await expect(client.verifyKey())
            .rejects.toThrow();

        const url = transport.mock.calls[0][0];
        expect(url).not.toContain(testKey);
    });

    it.each([
        [2, "The API key is invalid."],
        [5, "Torn API request limit reached. Try again later."],
        [9, "The Torn API is currently unavailable."],
        [16, "The API key has insufficient permissions."],
        [18, "The API key has been paused."]
    ])("handles API error %s", async (code, message) => {
        const { client } = createClient({
            error: { code }
        });

        await expect(client.verifyKey())
            .rejects.toThrow(message);
    });

    it("preserve the API error code", async () => {
        const { client } = createClient({
            error: { code: 2 }
        });

        await expect(client.verifyKey())
            .rejects.toMatchObject({
                name: "ApiError",
                code: 2
            });
    });

    it("handles unknown API errors", async () => {
        const { client } = createClient({
            error: { code: 999 }
        });

        await expect(client.verifyKey())
            .rejects.toThrow("Torn API error (999)");

    });

    it("handles HTTP failures", async () => {
        const { client } = createClient({}, 503);

        await expect(client.verifyKey())
            .rejects.toThrow("HTTP request failed (503).");
    });

    it("handles invalid JSON responses", async () => {
        const transport = vi.fn<ApiTransport>()
            .mockResolvedValue({
                status: 200,
                body: "Invalid JSON"
            });

        const client = new TornApiClient(
            () => testKey,
            transport
        );

        await expect(client.verifyKey())
            .rejects.toThrow(
                "Invalid response received from Torn."
            );
    });

    it("rejects unexpected response structures", async () => {
        const { client } = createClient({});

        await expect(client.verifyKey())
            .rejects.toThrow(
                "Unexpected key information response."
            );
    });

    it("handles network timeouts", async () => {
        const transport = vi.fn<ApiTransport>()
            .mockRejectedValue(
                new ApiError(
                    "The Torn API request timed out."
                )
            );

        const client = new TornApiClient(
            () => testKey,
            transport
        );

        await expect(client.verifyKey())
            .rejects.toThrow(
                "The Torn API request timed out."
            );
    });

    it("blocks requests exceeding the local rate limit", async () => {
        const transport = vi.fn<ApiTransport>()
            .mockResolvedValue({
                status: 200,
                body: JSON.stringify({
                    error: { code: 2 }
                })
            });

        const client = new TornApiClient(
            () => testKey,
            transport,
            new RateLimiter(1)
        );

        await expect(client.verifyKey())
            .rejects.toThrow();

        await expect(client.verifyKey())
            .rejects.toThrow(
                "Companion request limit reached."
            );

        expect(transport).toHaveBeenCalledTimes(1);
    });

    it("successfully verifies a valid API key", async () => {
        const { client } = createClient(
            validKeyResponse
        );

        const result = await client.verifyKey();

        expect(result).toEqual({
            userId: 1234567,
            accessLevel: 1,
            accessType: "Custom",
            selections: validKeyResponse.info.selections
        });
    });

    it("returns the correct player ID", async () => {
        const { client } = createClient(
            validKeyResponse
        );

        const result = await client.verifyKey();

        expect(result.userId).toBe(1234567);
    });

    it("returns available user selections", async () => {
        const { client } = createClient(
            validKeyResponse
        );

        const result = await client.verifyKey();

        expect(result.selections.user).toEqual([
            "basic",
            "bars",
            "cooldowns"
        ]);
    });

    it("accepts empty selection arrays", async () => {
        const { client } = createClient(
            validKeyResponse
        );

        const result = await client.verifyKey();

        expect(result.selections.faction)
            .toEqual([]);
    });

    it("rejects missing user information", async () => {
        const { client } = createClient({
            info: {
                ...validKeyResponse.info,
                user: null
            }
        });

        await expect(client.verifyKey())
            .rejects.toThrow(
                "Incomplete key information response."
            );
    });

    it("rejects an invalid player ID type", async () => {
        const { client } = createClient({
            info: {
                ...validKeyResponse.info,
                user: {
                    id: "1234567"
                }
            }
        });

        await expect(client.verifyKey())
            .rejects.toThrow(
                "Invalid key information."
            );
    });

    it("rejects invalid selection values", async () => {
        const { client } = createClient({
            info: {
                ...validKeyResponse.info,
                selections: {
                    user: [123, 456]
                }
            }
        });

        await expect(client.verifyKey())
            .rejects.toThrow(
                "Invalid API selection information."
            );
    });

    it("rejects missing access information", async () => {
        const { client } = createClient({
            info: {
                ...validKeyResponse.info,
                access: null
            }
        });

        await expect(client.verifyKey())
            .rejects.toThrow(
                "Incomplete key information response."
            );
    });

    it("retrieves player resource bars", async () => {
        const bars = {
            energy: {
                current: 125,
                maximum: 150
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
        };

        const { client, transport } =
            createClient({ bars });

        const before = Date.now();

        const result =
            await client.getPlayerBars();

        expect(result.bars).toEqual(bars);

        expect(result.fetchedAt)
            .toBeGreaterThanOrEqual(before);

        expect(result.fetchedAt)
            .toBeLessThanOrEqual(Date.now());

        expect(transport).toHaveBeenCalledWith(
            "https://api.torn.com/v2/user/bars",
            testKey
        );
    });

    it("handles insufficient bars permissions", async () => {
        const { client } = createClient({
            error: {
                code: 16
            }
        });

        await expect(client.getPlayerBars())
            .rejects.toThrow(
                "The API key has insufficient permissions."
            );
    });

    it("rejects malformed player bars responses", async () => {
        const { client } = createClient({
            bars: {}
        });

        await expect(client.getPlayerBars())
            .rejects.toThrow(
                "Missing energy resource information."
            );
    });

    it("retrieves live player chain information", async () => {
        const { client, transport } = createClient({
            bars: {
                chain: {
                    id: 12345,
                    current: 87,
                    max: 10000
                }
            }
        });

        const before = Date.now();

        const result = await client.getPlayerChain();

        expect(result.chain).toEqual({
            id: 12345,
            current: 87,
            maximum: 10000
        });

        expect(result.fetchedAt)
            .toBeGreaterThanOrEqual(before);

        expect(transport).toHaveBeenCalledWith(
            "https://api.torn.com/v2/user/bars",
            testKey
        );
    });

    it("handles missing chain information", async () => {
        const { client } = createClient({
            bars: {}
        });

        await expect(client.getPlayerChain())
            .rejects.toThrow(
                "Chain information is unavailable."
            );
    });

    it("handles insufficient chain permissions", async () => {
        const { client } = createClient({
            error: {
                code: 16
            }
        });

        await expect(client.getPlayerChain())
            .rejects.toThrow(
                "The API key has insufficient permissions."
            );
    });
});

describe("Torn API request authorisation", () => {
    const testKey = "1234567890abcdef";

    function setupAuthorisation() {
        const transport = vi.fn<ApiTransport>()
            .mockResolvedValue({
                status: 200,

                body: JSON.stringify({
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
                })
            });

        const client = new TornApiClient(
            () => testKey,
            transport
        );

        return { client, transport };
    }

    it("rejects unauthorised requests before transport", async () => {
        const { client, transport } =
            setupAuthorisation();

        await expect(
            client.getPlayerBars({
                forceRefresh: true,
                canRequest: () => false
            })
        ).rejects.toThrow(
            "Request authorisation is no longer valid."
        );

        expect(transport).not.toHaveBeenCalled();
    });

    it("fails closed when authorisation throws", async () => {
        const { client, transport } =
            setupAuthorisation();

        await expect(
            client.getPlayerBars({
                forceRefresh: true,
                canRequest: () => {
                    throw new Error("Unavailable");
                }
            })
        ).rejects.toThrow(
            "Request authorisation is no longer valid."
        );

        expect(transport).not.toHaveBeenCalled();
    });

    it("rejects consent withdrawn before deferred execution", async () => {
        const { client, transport } =
            setupAuthorisation();

        let authorised = true;

        const pending = client.getPlayerBars({
            forceRefresh: true,
            canRequest: () => authorised
        });

        authorised = false;

        await expect(pending).rejects.toThrow(
            "Request authorisation is no longer valid."
        );

        expect(transport).not.toHaveBeenCalled();
    });

    it("deduplicates requests sharing the same authorisation", async () => {
        const { client, transport } =
            setupAuthorisation();

        const options = {
            forceRefresh: true,
            canRequest: () => true
        };

        await Promise.all([
            client.getPlayerBars(options),
            client.getPlayerChain(options)
        ]);

        expect(transport).toHaveBeenCalledTimes(1);
    });

    it("does not apply automatic restrictions to manual requests", async () => {
        const { client, transport } =
            setupAuthorisation();

        let authorised = true;

        const automatic = client.getPlayerBars({
            forceRefresh: true,
            canRequest: () => authorised
        });

        const manual = client.getPlayerBars();

        authorised = false;

        const results = await Promise.allSettled([
            automatic,
            manual
        ]);

        expect(results[0].status).toBe("rejected");
        expect(results[1].status).toBe("fulfilled");

        expect(transport).toHaveBeenCalledTimes(1);
    });

    it("rejects responses after authorisation is withdrawn", async () => {
        const { client, transport } =
            setupAuthorisation();

        let authorised = true;

        const response = await transport(
            "https://api.torn.com/v2/user/bars",
            testKey
        );

        transport.mockClear();

        transport.mockImplementationOnce(async () => {
            authorised = false;

            return response;
        });

        await expect(
            client.getPlayerBars({
                forceRefresh: true,
                canRequest: () => authorised
            })
        ).rejects.toThrow(
            "Request authorisation is no longer valid."
        );

        expect(transport).toHaveBeenCalledTimes(1);
    });
});