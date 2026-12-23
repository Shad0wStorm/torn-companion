import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import { TornApiClient } from "../src/core/api/torn-api-client";
import { RateLimiter } from "../src/core/api/rate-limiter";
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

function setup() {
    let key: string | null = FIRST_KEY;
    let revision = 0;

    let resolveResponse!: (
        response: TransportResponse
    ) => void;

    const pendingResponse =
        new Promise<TransportResponse>(resolve => {
            resolveResponse = resolve;
        });

    const transport = vi.fn<ApiTransport>();

    transport.mockReturnValue(pendingResponse);

    const client = new TornApiClient(
        () => key,
        transport,
        new RateLimiter(),
        () => revision
    );

    function changeKey(value: string | null): void {
        key = value;
        revision++;
    }

    function completeRequest(): void {
        resolveResponse({
            status: 200,
            body: JSON.stringify(validResponse)
        });
    }

    return {
        client,
        transport,
        changeKey,
        completeRequest,

        changeStoredKey(value: string | null) {
            key = value;
        }
    };
}

describe("API credential invalidation", () => {
    it("accepts responses when credentials are unchanged", async () => {
        const {
            client,
            completeRequest
        } = setup();

        const request = client.getPlayerBars();

        completeRequest();

        const result = await request;

        expect(result.bars.energy.current).toBe(85);
    });

    it("rejects responses after key replacement", async () => {
        const {
            client,
            changeKey,
            completeRequest
        } = setup();

        const request = client.getPlayerBars();

        changeKey(SECOND_KEY);

        completeRequest();

        await expect(request).rejects.toThrow(
            "Credentials changed during the request."
        );
    });

    it("rejects responses after key removal", async () => {
        const {
            client,
            changeKey,
            completeRequest
        } = setup();

        const request = client.getPlayerBars();

        changeKey(null);

        completeRequest();

        await expect(request).rejects.toThrow(
            "Credentials changed during the request."
        );
    });

    it("rejects responses after removing and restoring the same key", async () => {
        const {
            client,
            changeKey,
            completeRequest
        } = setup();

        const request = client.getPlayerBars();

        changeKey(null);
        changeKey(FIRST_KEY);

        completeRequest();

        await expect(request).rejects.toThrow(
            "Credentials changed during the request."
        );
    });

    it("detects key changes without a revision update", async () => {
        const {
            client,
            changeStoredKey,
            completeRequest
        } = setup();

        const request = client.getPlayerBars();

        changeStoredKey(SECOND_KEY);

        completeRequest();

        await expect(request).rejects.toThrow(
            "Credentials changed during the request."
        );
    });

    it("protects live chain requests", async () => {
        const {
            client,
            changeKey,
            completeRequest
        } = setup();

        const request = client.getPlayerChain();

        changeKey(SECOND_KEY);

        completeRequest();

        await expect(request).rejects.toThrow(
            "Credentials changed during the request."
        );
    });

    it("protects API verification requests", async () => {
        const {
            client,
            changeKey,
            completeRequest
        } = setup();

        const request = client.verifyKey();

        changeKey(SECOND_KEY);

        completeRequest();

        await expect(request).rejects.toThrow(
            "Credentials changed during the request."
        );
    });

    it("does not expose API keys in credential errors", async () => {
        const {
            client,
            changeKey,
            completeRequest
        } = setup();

        const request = client.getPlayerBars();

        changeKey(SECOND_KEY);

        completeRequest();

        await expect(request).rejects.toMatchObject({
            message:
                "Credentials changed during the request. Refresh again."
        });
    });
});