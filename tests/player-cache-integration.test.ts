import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest";

import {
    createPlayerSnapshot,
    TEST_FINGERPRINT,
    OTHER_FINGERPRINT
} from "./fixtures/player-snapshot";

import {
    PLAYER_CACHE_POLICIES
} from "../src/core/player/cache/player-cache-policies";

type CredentialChangeEvent = {
    type: "credentials-changed";
    reason: "saved" | "removed" | "external";
    timestamp: number;
};

const mocks = vi.hoisted(() => ({
    getKey: vi.fn<() => string | null>(),
    getRevision: vi.fn<() => number>(),
    hasKey: vi.fn<() => boolean>(),
    subscribe: vi.fn(),
    fingerprint: vi.fn<(key: string) => Promise<string>>()
}));

vi.mock("../src/core/api/credentials", () => ({
    apiKeyService: {
        getKey: mocks.getKey,
        getRevision: mocks.getRevision,
        hasKey: mocks.hasKey,
        subscribe: mocks.subscribe
    }
}));

vi.mock("../src/core/api/credential-fingerprint", () => ({
    createCredentialFingerprint: mocks.fingerprint
}));

vi.mock("../src/core/concurrency/exclusive-lock", () => ({
    BrowserExclusiveLock: class {
        async runExclusive<T>(
            action: () => T
        ): Promise<T | null> {
            return action();
        }
    }
}));

const storage = new Map<string, unknown>();

const readStorage = vi.fn(
    (key: string, fallback: unknown) =>
        storage.has(key)
            ? storage.get(key)
            : fallback
);

const writeStorage = vi.fn(
    (key: string, value: unknown) => {
        storage.set(key, value);
    }
);

const deleteStorage = vi.fn(
    (key: string) => {
        storage.delete(key);
    }
);

let automatic: typeof import(
    "../src/core/api/automatic-retrieval"
);

let consent: typeof import(
    "../src/core/player/cache/player-cache-consent"
);

let cache: typeof import(
    "../src/core/player/cache/player-cache"
);

const credentialListeners =
    new Set<(event: CredentialChangeEvent) => void>();

const MAX_FINGERPRINT_CALLS = 50;

let fingerprintCalls = 0;

beforeEach(async () => {
    vi.resetModules();
    vi.resetAllMocks();

    storage.clear();
    credentialListeners.clear();

    fingerprintCalls = 0;

    mocks.getKey.mockReturnValue("test-key-a");
    mocks.getRevision.mockReturnValue(0);

    mocks.hasKey.mockImplementation(
        () => mocks.getKey() !== null
    );

    mocks.subscribe.mockImplementation(
        (listener: (event: CredentialChangeEvent) => void) => {
            credentialListeners.add(listener);

            return () => {
                credentialListeners.delete(listener);
            };
        }
    );

    mocks.fingerprint.mockImplementation(
        async key => {
            fingerprintCalls++;

            if (fingerprintCalls > MAX_FINGERPRINT_CALLS) {
                // Break a potential asynchronous feedback loop.
                mocks.getKey.mockReturnValue(null);

                throw new Error(
                    "Fingerprint execution limit exceeded."
                );
            }

            return key === "test-key-a"
                ? TEST_FINGERPRINT
                : OTHER_FINGERPRINT;
        }
    );

    readStorage.mockImplementation(
        (key, fallback) =>
            storage.has(key)
                ? storage.get(key)
                : fallback
    );

    writeStorage.mockImplementation(
        (key, value) => {
            storage.set(key, value);
        }
    );

    deleteStorage.mockImplementation(
        key => {
            storage.delete(key);
        }
    );

    vi.stubGlobal("GM_getValue", readStorage);
    vi.stubGlobal("GM_setValue", writeStorage);
    vi.stubGlobal("GM_deleteValue", deleteStorage);

    automatic = await import(
        "../src/core/api/automatic-retrieval"
    );

    consent = await import(
        "../src/core/player/cache/player-cache-consent"
    );

    cache = await import(
        "../src/core/player/cache/player-cache"
    );
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();

    credentialListeners.clear();
});

async function enableCacheConsent(): Promise<string> {
    expect(
        await automatic.enableAutomaticRetrieval()
    ).toBe(true);

    expect(
        await consent.enablePlayerCacheConsent()
    ).toBe(true);

    const grantId =
        consent.getCurrentPlayerCacheConsentGrantId(
            TEST_FINGERPRINT
        );

    if (grantId === null) {
        throw new Error(
            "Expected a valid cache consent grant."
        );
    }

    return grantId;
}

async function storeSnapshot() {
    const grantId = await enableCacheConsent();

    const snapshot = createPlayerSnapshot(
        Date.now(),
        TEST_FINGERPRINT,
        grantId
    );

    storage.set(
        PLAYER_CACHE_POLICIES.STORAGE_KEY,
        snapshot
    );

    return snapshot;
}

function notifyCredentialChange(
    reason: CredentialChangeEvent["reason"]
): void {
    const event: CredentialChangeEvent = {
        type: "credentials-changed",
        reason,
        timestamp: Date.now()
    };

    for (const listener of [...credentialListeners]) {
        listener(event);
    }
}

async function settleEvents(): Promise<void> {
    await new Promise<void>(
        resolve => setTimeout(resolve, 0)
    );

    expect(fingerprintCalls)
        .toBeLessThanOrEqual(MAX_FINGERPRINT_CALLS);
}

describe("Player cache consent integration", () => {
    it("synchronises cache consent once following external automatic consent", async () => {
        await enableCacheConsent();

        const listener = vi.fn();

        consent.subscribePlayerCacheConsent(listener);

        await automatic.synchroniseAutomaticRetrieval();

        await settleEvents();

        expect(listener)
            .toHaveBeenCalledTimes(1);

        expect(listener)
            .toHaveBeenCalledWith(true, "external");
    });

    it("does not recursively synchronise external cache consent", async () => {
        await enableCacheConsent();

        const listener = vi.fn();

        consent.subscribePlayerCacheConsent(listener);

        mocks.fingerprint.mockClear();

        await consent.synchronisePlayerCacheConsent();

        await settleEvents();

        expect(listener)
            .toHaveBeenCalledTimes(1);

        expect(mocks.fingerprint)
            .toHaveBeenCalledTimes(1);
    });

    it("preserves valid snapshots during external synchronisation", async () => {
        const snapshot = await storeSnapshot();

        deleteStorage.mockClear();
        writeStorage.mockClear();

        await automatic.synchroniseAutomaticRetrieval();

        await settleEvents();

        expect(
            storage.get(
                PLAYER_CACHE_POLICIES.STORAGE_KEY
            )
        ).toEqual(snapshot);

        expect(deleteStorage)
            .not.toHaveBeenCalled();

        expect(writeStorage)
            .not.toHaveBeenCalled();
    });

    it("does not enable cache consent when synchronising without consent", async () => {
        await automatic.enableAutomaticRetrieval();

        const listener = vi.fn();

        consent.subscribePlayerCacheConsent(listener);

        await consent.synchronisePlayerCacheConsent();

        await settleEvents();

        expect(listener)
            .toHaveBeenCalledTimes(1);

        expect(listener)
            .toHaveBeenCalledWith(false, "external");

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);
    });
});

describe("Player cache revocation integration", () => {
    it("does not recursively revoke local cache consent", async () => {
        await enableCacheConsent();

        const listener = vi.fn();

        consent.subscribePlayerCacheConsent(listener);

        deleteStorage.mockClear();

        expect(
            consent.revokePlayerCacheConsent()
        ).toBe(true);

        await settleEvents();

        expect(listener)
            .toHaveBeenCalledTimes(1);

        expect(listener)
            .toHaveBeenCalledWith(false, "local");

        const consentDeletions =
            deleteStorage.mock.calls.filter(
                ([key]) =>
                    key === consent.PLAYER_CACHE_CONSENT_STORAGE
            );

        expect(consentDeletions)
            .toHaveLength(1);
    });

    it("invalidates the persistent snapshot when cache consent is revoked", async () => {
        await storeSnapshot();

        const invalidate = vi.spyOn(
            cache.playerCache,
            "invalidate"
        );

        consent.revokePlayerCacheConsent();

        await settleEvents();

        expect(invalidate)
            .toHaveBeenCalledTimes(1);

        expect(
            storage.has(
                PLAYER_CACHE_POLICIES.STORAGE_KEY
            )
        ).toBe(false);

        expect(
            await cache.playerCache.load()
        ).toBeNull();
    });

    it("revokes cache consent when automatic retrieval is disabled", async () => {
        await storeSnapshot();

        expect(
            automatic.automaticRetrieval.revoke()
        ).toBe(true);

        await settleEvents();

        expect(
            storage.has(
                consent.PLAYER_CACHE_CONSENT_STORAGE
            )
        ).toBe(false);

        expect(
            storage.has(
                PLAYER_CACHE_POLICIES.STORAGE_KEY
            )
        ).toBe(false);

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);
    });

    it("does not invalidate snapshots when cache consent is enabled", async () => {
        const invalidate = vi.spyOn(
            cache.playerCache,
            "invalidate"
        );

        await enableCacheConsent();

        await settleEvents();

        expect(invalidate)
            .not.toHaveBeenCalled();
    });
});

describe("Player cache credential integration", () => {
    it("revokes cache consent following a local credential change", async () => {
        await storeSnapshot();

        mocks.getKey.mockReturnValue("test-key-b");
        mocks.getRevision.mockReturnValue(1);

        notifyCredentialChange("saved");

        await settleEvents();

        expect(
            storage.has(
                consent.PLAYER_CACHE_CONSENT_STORAGE
            )
        ).toBe(false);

        expect(
            storage.has(
                PLAYER_CACHE_POLICIES.STORAGE_KEY
            )
        ).toBe(false);

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);
    });

    it("preserves valid consent following an external credential notification", async () => {
        const snapshot = await storeSnapshot();

        const originalGrant =
            consent.getCurrentPlayerCacheConsentGrantId(
                TEST_FINGERPRINT
            );

        deleteStorage.mockClear();
        writeStorage.mockClear();

        notifyCredentialChange("external");

        await settleEvents();

        expect(
            consent.getCurrentPlayerCacheConsentGrantId(
                TEST_FINGERPRINT
            )
        ).toBe(originalGrant);

        expect(
            storage.get(
                PLAYER_CACHE_POLICIES.STORAGE_KEY
            )
        ).toEqual(snapshot);

        expect(deleteStorage)
            .not.toHaveBeenCalled();

        expect(writeStorage)
            .not.toHaveBeenCalled();
    });
});