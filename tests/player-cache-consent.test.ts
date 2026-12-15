import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest";

import {
    TEST_FINGERPRINT,
    OTHER_FINGERPRINT,
    TEST_CONSENT_GRANT_ID,
    OTHER_CONSENT_GRANT_ID
} from "./fixtures/player-snapshot";

import {
    isConsentGrantId
} from "../src/core/api/consent-grant";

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

beforeEach(async () => {
    vi.resetModules();
    vi.resetAllMocks();

    storage.clear();

    mocks.getKey.mockReturnValue("test-key-a");
    mocks.getRevision.mockReturnValue(0);

    mocks.hasKey.mockImplementation(
        () => mocks.getKey() !== null
    );

    mocks.fingerprint.mockResolvedValue(
        TEST_FINGERPRINT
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
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

async function enableAutomaticConsent(): Promise<string> {
    expect(
        await automatic.enableAutomaticRetrieval()
    ).toBe(true);

    const grantId =
        automatic.getCurrentAutomaticConsentGrantId(
            TEST_FINGERPRINT
        );

    if (grantId === null) {
        throw new Error(
            "Automatic consent grant was not created."
        );
    }

    return grantId;
}

async function enableCacheConsent(): Promise<string> {
    await enableAutomaticConsent();

    expect(
        await consent.enablePlayerCacheConsent()
    ).toBe(true);

    const grantId =
        consent.getCurrentPlayerCacheConsentGrantId(
            TEST_FINGERPRINT
        );

    if (grantId === null) {
        throw new Error(
            "Player cache consent grant was not created."
        );
    }

    return grantId;
}

describe("Player cache consent lifecycle", () => {
    it("is disabled by default", async () => {
        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);

        expect(
            consent.getCurrentPlayerCacheConsentGrantId(
                TEST_FINGERPRINT
            )
        ).toBeNull();
    });

    it("rejects enabling without credentials", async () => {
        mocks.getKey.mockReturnValue(null);

        expect(
            await consent.enablePlayerCacheConsent()
        ).toBe(false);

        expect(writeStorage)
            .not.toHaveBeenCalled();
    });

    it("requires automatic retrieval consent", async () => {
        expect(
            await consent.enablePlayerCacheConsent()
        ).toBe(false);

        expect(writeStorage)
            .not.toHaveBeenCalled();
    });

    it("does not automatically enable caching with automatic retrieval", async () => {
        await enableAutomaticConsent();

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);

        expect(
            storage.has(
                consent.PLAYER_CACHE_CONSENT_STORAGE
            )
        ).toBe(false);
    });

    it("creates a valid grant bound to automatic consent", async () => {
        const automaticGrantId =
            await enableAutomaticConsent();

        expect(
            await consent.enablePlayerCacheConsent()
        ).toBe(true);

        const grantId =
            consent.getCurrentPlayerCacheConsentGrantId(
                TEST_FINGERPRINT
            );

        expect(
            isConsentGrantId(grantId)
        ).toBe(true);

        expect(grantId)
            .not.toBe(automaticGrantId);

        expect(
            storage.get(
                consent.PLAYER_CACHE_CONSENT_STORAGE
            )
        ).toEqual({
            credentialFingerprint: TEST_FINGERPRINT,
            automaticGrantId,
            grantId
        });

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(true);
    });

    it("preserves the current grant when repeatedly enabled", async () => {
        const originalGrant =
            await enableCacheConsent();

        writeStorage.mockClear();

        expect(
            await consent.enablePlayerCacheConsent()
        ).toBe(true);

        expect(
            consent.getCurrentPlayerCacheConsentGrantId(
                TEST_FINGERPRINT
            )
        ).toBe(originalGrant);

        expect(writeStorage)
            .not.toHaveBeenCalled();
    });

    it("revokes cache consent without revoking automatic retrieval", async () => {
        await enableCacheConsent();

        expect(
            consent.revokePlayerCacheConsent()
        ).toBe(true);

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);

        expect(
            await automatic.hasAutomaticRetrievalConsent()
        ).toBe(true);

        expect(
            storage.has(
                consent.PLAYER_CACHE_CONSENT_STORAGE
            )
        ).toBe(false);
    });

    it("creates a different grant after cache reauthorisation", async () => {
        const originalGrant =
            await enableCacheConsent();

        expect(
            consent.revokePlayerCacheConsent()
        ).toBe(true);

        expect(
            await consent.enablePlayerCacheConsent()
        ).toBe(true);

        const replacementGrant =
            consent.getCurrentPlayerCacheConsentGrantId(
                TEST_FINGERPRINT
            );

        expect(
            isConsentGrantId(replacementGrant)
        ).toBe(true);

        expect(replacementGrant)
            .not.toBe(originalGrant);
    });

    it("rejects cache consent for different credentials", async () => {
        await enableCacheConsent();

        expect(
            consent.getCurrentPlayerCacheConsentGrantId(
                OTHER_FINGERPRINT
            )
        ).toBeNull();

        mocks.getKey.mockReturnValue("test-key-b");
        mocks.getRevision.mockReturnValue(1);

        mocks.fingerprint.mockResolvedValue(
            OTHER_FINGERPRINT
        );

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);
    });

    it("rejects legacy fingerprint-only cache consent", async () => {
        await enableAutomaticConsent();

        storage.set(
            consent.PLAYER_CACHE_CONSENT_STORAGE,
            TEST_FINGERPRINT
        );

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);
    });
});

describe("Player cache parent grant isolation", () => {
    it("invalidates cache consent when automatic consent is revoked", async () => {
        await enableCacheConsent();

        expect(
            automatic.automaticRetrieval.revoke()
        ).toBe(true);

        expect(
            consent.getCurrentPlayerCacheConsentGrantId(
                TEST_FINGERPRINT
            )
        ).toBeNull();

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);
    });

    it("does not restore previous cache consent when automatic retrieval is reauthorised", async () => {
        await enableCacheConsent();

        automatic.automaticRetrieval.revoke();

        await enableAutomaticConsent();

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);

        expect(
            storage.has(
                consent.PLAYER_CACHE_CONSENT_STORAGE
            )
        ).toBe(true);
    });

    it("creates a new cache grant under replacement automatic consent", async () => {
        const originalCacheGrant =
            await enableCacheConsent();

        automatic.automaticRetrieval.revoke();

        const replacementAutomaticGrant =
            await enableAutomaticConsent();

        expect(
            await consent.enablePlayerCacheConsent()
        ).toBe(true);

        const replacementCacheGrant =
            consent.getCurrentPlayerCacheConsentGrantId(
                TEST_FINGERPRINT
            );

        expect(
            isConsentGrantId(replacementCacheGrant)
        ).toBe(true);

        expect(replacementCacheGrant)
            .not.toBe(originalCacheGrant);

        expect(
            storage.get(
                consent.PLAYER_CACHE_CONSENT_STORAGE
            )
        ).toEqual({
            credentialFingerprint: TEST_FINGERPRINT,
            automaticGrantId: replacementAutomaticGrant,
            grantId: replacementCacheGrant
        });
    });

    it("rejects a cache record with a mismatched parent grant", async () => {
        const automaticGrantId =
            await enableAutomaticConsent();

        const mismatchedGrant =
            automaticGrantId === TEST_CONSENT_GRANT_ID
                ? OTHER_CONSENT_GRANT_ID
                : TEST_CONSENT_GRANT_ID;

        storage.set(
            consent.PLAYER_CACHE_CONSENT_STORAGE,
            {
                credentialFingerprint: TEST_FINGERPRINT,
                automaticGrantId: mismatchedGrant,
                grantId: TEST_CONSENT_GRANT_ID
            }
        );

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);
    });
});

describe("Player cache consent storage failures", () => {
    it("fails closed when storage cannot be read", async () => {
        await enableCacheConsent();

        readStorage.mockImplementation(() => {
            throw new Error("Storage unavailable");
        });

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);

        expect(
            consent.getCurrentPlayerCacheConsentGrantId(
                TEST_FINGERPRINT
            )
        ).toBeNull();
    });

    it("rejects enabling when consent cannot be written", async () => {
        await enableAutomaticConsent();

        writeStorage.mockImplementation(() => {
            throw new Error("Write failed");
        });

        expect(
            await consent.enablePlayerCacheConsent()
        ).toBe(false);

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);
    });

    it("rejects enabling when fingerprint generation fails", async () => {
        await enableAutomaticConsent();

        mocks.fingerprint.mockRejectedValueOnce(
            new Error("Fingerprint failed")
        );

        expect(
            await consent.enablePlayerCacheConsent()
        ).toBe(false);

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);
    });

    it("invalidates stored consent when deletion fails", async () => {
        await enableCacheConsent();

        deleteStorage.mockImplementation(() => {
            throw new Error("Deletion failed");
        });

        expect(
            consent.revokePlayerCacheConsent()
        ).toBe(true);

        expect(
            storage.get(
                consent.PLAYER_CACHE_CONSENT_STORAGE
            )
        ).toBeNull();

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);
    });

    it("blocks local access when both revocation operations fail", async () => {
        await enableCacheConsent();

        deleteStorage.mockImplementation(() => {
            throw new Error("Deletion failed");
        });

        writeStorage.mockImplementation(() => {
            throw new Error("Write failed");
        });

        expect(
            consent.revokePlayerCacheConsent()
        ).toBe(false);

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);

        expect(
            consent.getCurrentPlayerCacheConsentGrantId(
                TEST_FINGERPRINT
            )
        ).toBeNull();

        expect(
            storage.has(
                consent.PLAYER_CACHE_CONSENT_STORAGE
            )
        ).toBe(true);
    });
});

describe("Player cache failed revocation regression", () => {
    it("does not restore revoked consent during synchronisation after storage failure", async () => {
        await enableCacheConsent();

        deleteStorage.mockImplementation(() => {
            throw new Error("Deletion failed");
        });

        writeStorage.mockImplementation(() => {
            throw new Error("Write failed");
        });

        expect(
            consent.revokePlayerCacheConsent()
        ).toBe(false);

        await consent.synchronisePlayerCacheConsent();

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);

        expect(
            consent.getCurrentPlayerCacheConsentGrantId(
                TEST_FINGERPRINT
            )
        ).toBeNull();
    });

    it("creates a new grant after failed revocation and explicit reauthorisation", async () => {
        const originalGrant =
            await enableCacheConsent();

        deleteStorage.mockImplementationOnce(() => {
            throw new Error("Deletion failed");
        });

        writeStorage.mockImplementationOnce(() => {
            throw new Error("Write failed");
        });

        expect(
            consent.revokePlayerCacheConsent()
        ).toBe(false);

        expect(
            await consent.enablePlayerCacheConsent()
        ).toBe(true);

        const replacementGrant =
            consent.getCurrentPlayerCacheConsentGrantId(
                TEST_FINGERPRINT
            );

        expect(
            isConsentGrantId(replacementGrant)
        ).toBe(true);

        expect(replacementGrant)
            .not.toBe(originalGrant);
    });

    it("allows revocation to be retried after storage recovers", async () => {
        await enableCacheConsent();

        deleteStorage.mockImplementationOnce(() => {
            throw new Error("Deletion failed");
        });

        writeStorage.mockImplementationOnce(() => {
            throw new Error("Write failed");
        });

        expect(
            consent.revokePlayerCacheConsent()
        ).toBe(false);

        expect(
            consent.revokePlayerCacheConsent()
        ).toBe(true);

        await consent.synchronisePlayerCacheConsent();

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);

        expect(
            storage.has(
                consent.PLAYER_CACHE_CONSENT_STORAGE
            )
        ).toBe(false);
    });

    it("does not restore consent after successful fallback invalidation", async () => {
        await enableCacheConsent();

        deleteStorage.mockImplementationOnce(() => {
            throw new Error("Deletion failed");
        });

        expect(
            consent.revokePlayerCacheConsent()
        ).toBe(true);

        await consent.synchronisePlayerCacheConsent();

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);
    });
});

describe("Player cache consent race conditions", () => {
    it("rejects pending enable after cache consent is revoked", async () => {
        await enableAutomaticConsent();

        let resolveFingerprint!: (value: string) => void;

        mocks.fingerprint.mockImplementationOnce(
            () => new Promise<string>(resolve => {
                resolveFingerprint = resolve;
            })
        );

        const pending =
            consent.enablePlayerCacheConsent();

        consent.revokePlayerCacheConsent();

        resolveFingerprint(TEST_FINGERPRINT);

        expect(await pending).toBe(false);

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);
    });

    it("rejects pending enable after credentials change", async () => {
        await enableAutomaticConsent();

        let resolveFingerprint!: (value: string) => void;

        mocks.fingerprint.mockImplementationOnce(
            () => new Promise<string>(resolve => {
                resolveFingerprint = resolve;
            })
        );

        const pending =
            consent.enablePlayerCacheConsent();

        mocks.getKey.mockReturnValue("test-key-b");
        mocks.getRevision.mockReturnValue(1);

        mocks.fingerprint.mockResolvedValue(
            OTHER_FINGERPRINT
        );

        resolveFingerprint(TEST_FINGERPRINT);

        expect(await pending).toBe(false);

        expect(
            storage.has(
                consent.PLAYER_CACHE_CONSENT_STORAGE
            )
        ).toBe(false);
    });

    it("rejects pending enable after automatic consent is revoked", async () => {
        await enableAutomaticConsent();

        let resolveFingerprint!: (value: string) => void;

        mocks.fingerprint.mockImplementationOnce(
            () => new Promise<string>(resolve => {
                resolveFingerprint = resolve;
            })
        );

        const pending =
            consent.enablePlayerCacheConsent();

        automatic.automaticRetrieval.revoke();

        resolveFingerprint(TEST_FINGERPRINT);

        expect(await pending).toBe(false);

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);
    });

    it("rejects pending verification after cache consent is revoked", async () => {
        await enableCacheConsent();

        let resolveFingerprint!: (value: string) => void;

        mocks.fingerprint.mockImplementationOnce(
            () => new Promise<string>(resolve => {
                resolveFingerprint = resolve;
            })
        );

        const pending =
            consent.hasPlayerCacheConsent();

        consent.revokePlayerCacheConsent();

        resolveFingerprint(TEST_FINGERPRINT);

        expect(await pending).toBe(false);
    });

    it("rejects pending verification after automatic consent is revoked", async () => {
        await enableCacheConsent();

        let resolveFingerprint!: (value: string) => void;

        mocks.fingerprint.mockImplementationOnce(
            () => new Promise<string>(resolve => {
                resolveFingerprint = resolve;
            })
        );

        const pending =
            consent.hasPlayerCacheConsent();

        automatic.automaticRetrieval.revoke();

        resolveFingerprint(TEST_FINGERPRINT);

        expect(await pending).toBe(false);
    });
});

describe("Player cache replacement grant protection", () => {
    it("rejects pending cache enable after automatic consent is replaced", async () => {
        const originalGrant =
            await enableAutomaticConsent();

        let resolveFingerprint!: (value: string) => void;

        mocks.fingerprint.mockImplementationOnce(
            () => new Promise<string>(resolve => {
                resolveFingerprint = resolve;
            })
        );

        const pending =
            consent.enablePlayerCacheConsent();

        automatic.automaticRetrieval.revoke();

        const replacementGrant =
            await enableAutomaticConsent();

        expect(replacementGrant)
            .not.toBe(originalGrant);

        resolveFingerprint(TEST_FINGERPRINT);

        expect(await pending).toBe(false);

        expect(
            await consent.hasPlayerCacheConsent()
        ).toBe(false);

        expect(
            storage.has(
                consent.PLAYER_CACHE_CONSENT_STORAGE
            )
        ).toBe(false);
    });
});