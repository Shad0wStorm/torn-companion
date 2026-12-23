import {
    describe,
    it,
    expect,
    vi,
    beforeEach
} from "vitest";

import type {
    ApiTransport
} from "../src/core/api/api-transport";

import type {
    CredentialChangeEvent
} from "../src/types/events";

const TEST_KEY = "1234567890abcdef";

const OTHER_KEY = "abcdef1234567890";

const mocks = vi.hoisted(() => ({
    getKey: vi.fn<() => string | null>(),

    hasKey: vi.fn<() => boolean>(),

    getRevision: vi.fn<() => number>(),

    subscribe: vi.fn(),

    transport: vi.fn<ApiTransport>()
}));

vi.mock("../src/core/api/credentials", () => ({
    apiKeyService: {
        getKey: mocks.getKey,

        hasKey: mocks.hasKey,

        getRevision: mocks.getRevision,

        subscribe: mocks.subscribe
    }
}));

vi.mock("../src/core/api/api-transport", () => ({
    userscriptTransport: mocks.transport
}));

const listeners = new Set<
    (event: CredentialChangeEvent) => void
>();

const KEY_RESPONSE = {
    status: 200,

    body: JSON.stringify({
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
    })
};

beforeEach(() => {
    vi.resetModules();

    vi.resetAllMocks();

    listeners.clear();

    mocks.getKey.mockReturnValue(TEST_KEY);

    mocks.hasKey.mockImplementation(
        () => mocks.getKey() !== null
    );

    mocks.getRevision.mockReturnValue(0);

    mocks.transport.mockResolvedValue(
        KEY_RESPONSE
    );

    mocks.subscribe.mockImplementation(
        (
            listener: (
                event: CredentialChangeEvent
            ) => void
        ) => {
            listeners.add(listener);

            return () => {
                listeners.delete(listener);
            };
        }
    );
});

async function loadProductionModules() {
    const { apiConnection } =
        await import(
            "../src/core/api/api-connection"
        );

    const { tornApi } =
        await import(
            "../src/core/api/api"
        );

    return {
        apiConnection,
        tornApi
    };
}

function changeCredentials(
    key: string | null,

    reason: CredentialChangeEvent["reason"]
): void {
    const revision = mocks.getRevision();

    mocks.getKey.mockReturnValue(key);

    mocks.getRevision.mockReturnValue(
        revision + 1
    );

    const event: CredentialChangeEvent = {
        type: "credentials-changed",

        reason,

        timestamp: Date.now()
    };

    for (const listener of [...listeners]) {
        listener(event);
    }
}

describe("Production API connection initialisation", () => {
    it("initialises without saved credentials", async () => {
        mocks.getKey.mockReturnValue(null);

        const { apiConnection } =
            await loadProductionModules();

        expect(apiConnection.getState().status)
            .toBe("not-configured");

        expect(mocks.transport)
            .not.toHaveBeenCalled();
    });

    it("initialises saved credentials as unverified", async () => {
        const { apiConnection } =
            await loadProductionModules();

        expect(apiConnection.getState().status)
            .toBe("not-verified");

        expect(mocks.transport)
            .not.toHaveBeenCalled();
    });

    it("handles unavailable credential storage", async () => {
        mocks.hasKey.mockImplementation(() => {
            throw new Error("Storage unavailable");
        });

        const { apiConnection } =
            await loadProductionModules();

        expect(apiConnection.getState().status)
            .toBe("not-configured");
    });

    it("reports activity from the production API client", async () => {
        const { apiConnection, tornApi } =
            await loadProductionModules();

        await tornApi.verifyKey();

        expect(apiConnection.getState())
            .toMatchObject({
                status: "connected",
                activeRequests: 0,
                errorCode: null
            });

        expect(mocks.transport)
            .toHaveBeenCalledTimes(1);
    });

    it("reports failures from the production API client", async () => {
        mocks.transport.mockResolvedValueOnce({
            status: 200,

            body: JSON.stringify({
                error: { code: 2 }
            })
        });

        const { apiConnection, tornApi } =
            await loadProductionModules();

        await expect(tornApi.verifyKey())
            .rejects.toThrow();

        expect(apiConnection.getState())
            .toMatchObject({
                status: "invalid-credentials",
                errorCode: 2,
                activeRequests: 0
            });
    });
});

describe("Production API connection credential lifecycle", () => {
    it("resets connection state when credentials are saved", async () => {
        mocks.getKey.mockReturnValue(null);

        const { apiConnection } =
            await loadProductionModules();

        changeCredentials(TEST_KEY, "saved");

        expect(apiConnection.getState().status)
            .toBe("not-verified");

        expect(mocks.transport)
            .not.toHaveBeenCalled();
    });

    it("resets connection history when credentials are replaced", async () => {
        const { apiConnection, tornApi } =
            await loadProductionModules();

        await tornApi.verifyKey();

        changeCredentials(OTHER_KEY, "saved");

        expect(apiConnection.getState()).toEqual({
            status: "not-verified",
            activeRequests: 0,
            lastAttemptAt: null,
            lastSuccessAt: null,
            lastFailureAt: null,
            errorCode: null
        });
    });

    it("clears connection history when credentials are removed", async () => {
        const { apiConnection, tornApi } =
            await loadProductionModules();

        await tornApi.verifyKey();

        changeCredentials(null, "removed");

        expect(apiConnection.getState()).toEqual({
            status: "not-configured",
            activeRequests: 0,
            lastAttemptAt: null,
            lastSuccessAt: null,
            lastFailureAt: null,
            errorCode: null
        });
    });

    it("handles external credential replacement", async () => {
        const { apiConnection, tornApi } =
            await loadProductionModules();

        await tornApi.verifyKey();

        changeCredentials(OTHER_KEY, "external");

        expect(apiConnection.getState())
            .toMatchObject({
                status: "not-verified",
                lastSuccessAt: null
            });
    });

    it("handles external credential removal", async () => {
        const { apiConnection, tornApi } =
            await loadProductionModules();

        await tornApi.verifyKey();

        changeCredentials(null, "external");

        expect(apiConnection.getState().status)
            .toBe("not-configured");
    });

    it("ignores responses belonging to replaced credentials", async () => {
        const { apiConnection, tornApi } =
            await loadProductionModules();

        mocks.transport.mockImplementationOnce(
            async () => {
                changeCredentials(
                    OTHER_KEY,
                    "external"
                );

                return KEY_RESPONSE;
            }
        );

        await expect(tornApi.verifyKey())
            .rejects.toThrow(
                "Credentials changed during the request."
            );

        expect(apiConnection.getState())
            .toMatchObject({
                status: "not-verified",
                activeRequests: 0,
                lastSuccessAt: null,
                lastFailureAt: null
            });
    });

    it("establishes connectivity using replacement credentials", async () => {
        const { apiConnection, tornApi } =
            await loadProductionModules();

        await tornApi.verifyKey();

        changeCredentials(OTHER_KEY, "saved");

        await tornApi.verifyKey();

        expect(apiConnection.getState().status)
            .toBe("connected");

        expect(mocks.transport)
            .toHaveBeenLastCalledWith(
                "https://api.torn.com/v2/key/info",
                OTHER_KEY
            );
    });
});