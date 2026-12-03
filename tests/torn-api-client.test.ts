import { describe, expect, it, vi } from "vitest";

import { TornApiClient } from "../src/core/api/torn-api-client";
import { ApiError } from "../src/core/api/api-error";
import { RateLimiter } from "../src/core/api/rate-limiter";
import { ApiTransport } from "../src/core/api/api-transport";

describe("Torn API Client", () => {
    const testKey = "1234567890abcdef";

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

        await expect(client .verifyKey())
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
});