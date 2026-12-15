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
    TEST_CONSENT_GRANT_ID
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

let consent: typeof import(
    "../src/core/api/automatic-retrieval"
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

    consent = await import(
        "../src/core/api/automatic-retrieval"
    );
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("Automatic retrieval consent lifecycle", () => {
    it("is disabled by default", async () => {
        expect(
            consent.automaticRetrieval.isEnabled()
        ).toBe(false);

        expect(
            await consent.hasAutomaticRetrievalConsent()
        ).toBe(false);

        expect(
            consent.getCurrentAutomaticConsentGrantId(
                TEST_FINGERPRINT
            )
        ).toBeNull();
    });

    it("rejects enabling without credentials", async () => {
        mocks.getKey.mockReturnValue(null);

        expect(
            await consent.enableAutomaticRetrieval()
        ).toBe(false);

        expect(writeStorage)
            .not.toHaveBeenCalled();
    });

    it("creates a valid credential-bound consent grant", async () => {
        expect(
            await consent.enableAutomaticRetrieval()
        ).toBe(true);

        const grantId =
            consent.getCurrentAutomaticConsentGrantId(
                TEST_FINGERPRINT
            );

        expect(
            isConsentGrantId(grantId)
        ).toBe(true);

        expect(
            storage.get(
                consent.AUTOMATIC_CONSENT_STORAGE
            )
        ).toEqual({
            credentialFingerprint: TEST_FINGERPRINT,
            grantId
        });

        expect(
            storage.get(
                consent.AUTOMATIC_RETRIEVAL_STORAGE
            )
        ).toBe(true);

        expect(
            await consent.hasAutomaticRetrievalConsent()
        ).toBe(true);
    });

    it("preserves the grant when repeatedly enabled", async () => {
        expect(
            await consent.enableAutomaticRetrieval()
        ).toBe(true);

        const originalGrant =
            consent.getCurrentAutomaticConsentGrantId(
                TEST_FINGERPRINT
            );

        writeStorage.mockClear();

        expect(
            await consent.enableAutomaticRetrieval()
        ).toBe(true);

        expect(
            consent.getCurrentAutomaticConsentGrantId(
                TEST_FINGERPRINT
            )
        ).toBe(originalGrant);

        expect(writeStorage)
            .not.toHaveBeenCalled();
    });

    it("revokes the current consent grant", async () => {
        await consent.enableAutomaticRetrieval();

        expect(
            consent.automaticRetrieval.revoke()
        ).toBe(true);

        expect(
            storage.has(
                consent.AUTOMATIC_CONSENT_STORAGE
            )
        ).toBe(false);

        expect(
            consent.automaticRetrieval.isEnabled()
        ).toBe(false);

        expect(
            await consent.hasAutomaticRetrievalConsent()
        ).toBe(false);
    });

    it("creates a different grant after reauthorisation", async () => {
        await consent.enableAutomaticRetrieval();

        const originalGrant =
            consent.getCurrentAutomaticConsentGrantId(
                TEST_FINGERPRINT
            );

        consent.automaticRetrieval.revoke();

        expect(
            await consent.enableAutomaticRetrieval()
        ).toBe(true);

        const replacementGrant =
            consent.getCurrentAutomaticConsentGrantId(
                TEST_FINGERPRINT
            );

        expect(
            isConsentGrantId(replacementGrant)
        ).toBe(true);

        expect(replacementGrant)
            .not.toBe(originalGrant);
    });

    it("rejects consent for different credentials", async () => {
        await consent.enableAutomaticRetrieval();

        expect(
            consent.getCurrentAutomaticConsentGrantId(
                OTHER_FINGERPRINT
            )
        ).toBeNull();

        mocks.getKey.mockReturnValue("test-key-b");
        mocks.getRevision.mockReturnValue(1);

        mocks.fingerprint.mockResolvedValue(
            OTHER_FINGERPRINT
        );

        expect(
            await consent.hasAutomaticRetrievalConsent()
        ).toBe(false);
    });

    it("revokes consent following a credential change notification", async () => {
        await consent.enableAutomaticRetrieval();

        const listener =
            mocks.subscribe.mock.calls[0][0] as () => void;

        mocks.getKey.mockReturnValue("test-key-b");
        mocks.getRevision.mockReturnValue(1);

        listener();

        expect(
            consent.automaticRetrieval.isEnabled()
        ).toBe(false);

        expect(
            storage.has(
                consent.AUTOMATIC_CONSENT_STORAGE
            )
        ).toBe(false);
    });

    it("rejects legacy fingerprint-only consent", async () => {
        storage.set(
            consent.AUTOMATIC_RETRIEVAL_STORAGE,
            true
        );

        storage.set(
            consent.AUTOMATIC_CONSENT_STORAGE,
            TEST_FINGERPRINT
        );

        expect(
            consent.automaticRetrieval.isEnabled()
        ).toBe(false);

        expect(
            await consent.hasAutomaticRetrievalConsent()
        ).toBe(false);
    });

    it("rejects consent when the enabled flag is false", async () => {
        storage.set(
            consent.AUTOMATIC_RETRIEVAL_STORAGE,
            false
        );

        storage.set(
            consent.AUTOMATIC_CONSENT_STORAGE,
            {
                credentialFingerprint: TEST_FINGERPRINT,
                grantId: TEST_CONSENT_GRANT_ID
            }
        );

        expect(
            consent.getCurrentAutomaticConsentGrantId(
                TEST_FINGERPRINT
            )
        ).toBeNull();
    });
});

describe("Automatic retrieval consent race conditions", () => {
    it("rejects pending enable after revocation", async () => {
        let resolveFingerprint!: (value: string) => void;

        mocks.fingerprint.mockImplementationOnce(
            () => new Promise<string>(resolve => {
                resolveFingerprint = resolve;
            })
        );

        const pending =
            consent.enableAutomaticRetrieval();

        consent.automaticRetrieval.revoke();

        resolveFingerprint(TEST_FINGERPRINT);

        expect(await pending).toBe(false);

        expect(
            consent.automaticRetrieval.isEnabled()
        ).toBe(false);

        expect(
            storage.has(
                consent.AUTOMATIC_CONSENT_STORAGE
            )
        ).toBe(false);
    });

    it("rejects pending enable after credentials change", async () => {
        let resolveFingerprint!: (value: string) => void;

        mocks.fingerprint.mockImplementationOnce(
            () => new Promise<string>(resolve => {
                resolveFingerprint = resolve;
            })
        );

        const pending =
            consent.enableAutomaticRetrieval();

        mocks.getKey.mockReturnValue("test-key-b");
        mocks.getRevision.mockReturnValue(1);

        resolveFingerprint(TEST_FINGERPRINT);

        expect(await pending).toBe(false);

        expect(writeStorage)
            .not.toHaveBeenCalled();
    });

    it("rejects pending consent verification after revocation", async () => {
        await consent.enableAutomaticRetrieval();

        let resolveFingerprint!: (value: string) => void;

        mocks.fingerprint.mockImplementationOnce(
            () => new Promise<string>(resolve => {
                resolveFingerprint = resolve;
            })
        );

        const pending =
            consent.hasAutomaticRetrievalConsent();

        consent.automaticRetrieval.revoke();

        resolveFingerprint(TEST_FINGERPRINT);

        expect(await pending).toBe(false);
    });

    it("does not let an obsolete enable failure revoke newer consent", async () => {
        let rejectFingerprint!: (reason: Error) => void;

        mocks.fingerprint.mockImplementationOnce(
            () => new Promise<string>((_resolve, reject) => {
                rejectFingerprint = reject;
            })
        );

        const obsolete =
            consent.enableAutomaticRetrieval();

        expect(
            await consent.enableAutomaticRetrieval()
        ).toBe(true);

        const currentGrant =
            consent.getCurrentAutomaticConsentGrantId(
                TEST_FINGERPRINT
            );

        rejectFingerprint(
            new Error("Fingerprint failed")
        );

        expect(await obsolete).toBe(false);

        expect(
            isConsentGrantId(currentGrant)
        ).toBe(true);

        expect(
            consent.getCurrentAutomaticConsentGrantId(
                TEST_FINGERPRINT
            )
        ).toBe(currentGrant);
    });
});

describe("Automatic retrieval consent storage failures", () => {
    it("fails closed when storage cannot be read", async () => {
        await consent.enableAutomaticRetrieval();

        readStorage.mockImplementation(() => {
            throw new Error("Storage unavailable");
        });

        expect(
            consent.automaticRetrieval.isEnabled()
        ).toBe(false);

        expect(
            await consent.hasAutomaticRetrievalConsent()
        ).toBe(false);

        expect(
            consent.getCurrentAutomaticConsentGrantId(
                TEST_FINGERPRINT
            )
        ).toBeNull();
    });

    it("rejects enabling when storage cannot be written", async () => {
        writeStorage.mockImplementation(() => {
            throw new Error("Storage unavailable");
        });

        expect(
            await consent.enableAutomaticRetrieval()
        ).toBe(false);

        expect(
            consent.automaticRetrieval.isEnabled()
        ).toBe(false);
    });

    it("blocks local consent when deletion fails", async () => {
        await consent.enableAutomaticRetrieval();

        deleteStorage.mockImplementation(() => {
            throw new Error("Deletion failed");
        });

        expect(
            consent.automaticRetrieval.revoke()
        ).toBe(false);

        expect(
            consent.automaticRetrieval.isEnabled()
        ).toBe(false);

        expect(
            consent.getCurrentAutomaticConsentGrantId(
                TEST_FINGERPRINT
            )
        ).toBeNull();

        expect(
            storage.has(
                consent.AUTOMATIC_CONSENT_STORAGE
            )
        ).toBe(true);
    });

    it("rejects enabling when fingerprint generation fails", async () => {
        mocks.fingerprint.mockRejectedValueOnce(
            new Error("Fingerprint failed")
        );

        expect(
            await consent.enableAutomaticRetrieval()
        ).toBe(false);

        expect(
            consent.automaticRetrieval.isEnabled()
        ).toBe(false);
    });
});

describe("Automatic retrieval failed revocation regression", () => {
    it("does not restore revoked consent during synchronisation after failed deletion", async () => {
        expect(
            await consent.enableAutomaticRetrieval()
        ).toBe(true);

        deleteStorage.mockImplementation(() => {
            throw new Error("Deletion failed");
        });

        expect(
            consent.automaticRetrieval.revoke()
        ).toBe(false);

        expect(
            consent.automaticRetrieval.isEnabled()
        ).toBe(false);

        await consent.synchroniseAutomaticRetrieval();

        expect(
            consent.automaticRetrieval.isEnabled()
        ).toBe(false);

        expect(
            consent.getCurrentAutomaticConsentGrantId(
                TEST_FINGERPRINT
            )
        ).toBeNull();
    });

    describe("Automatic retrieval defensive revocation", () => {
        it("disables the stored preference when consent deletion fails", async () => {
            expect(
                await consent.enableAutomaticRetrieval()
            ).toBe(true);

            deleteStorage.mockImplementation(() => {
                throw new Error("Deletion failed");
            });

            expect(
                consent.automaticRetrieval.revoke()
            ).toBe(false);

            expect(
                storage.get(
                    consent.AUTOMATIC_RETRIEVAL_STORAGE
                )
            ).toBe(false);

            expect(
                storage.has(
                    consent.AUTOMATIC_CONSENT_STORAGE
                )
            ).toBe(true);

            expect(
                consent.automaticRetrieval.isEnabled()
            ).toBe(false);
        });

        it("removes consent when disabling the preference fails", async () => {
            expect(
                await consent.enableAutomaticRetrieval()
            ).toBe(true);

            writeStorage.mockImplementation(() => {
                throw new Error("Write failed");
            });

            expect(
                consent.automaticRetrieval.revoke()
            ).toBe(false);

            expect(
                storage.has(
                    consent.AUTOMATIC_CONSENT_STORAGE
                )
            ).toBe(false);

            expect(
                consent.automaticRetrieval.isEnabled()
            ).toBe(false);
        });

        it("remains locally blocked when both revocation operations fail", async () => {
            expect(
                await consent.enableAutomaticRetrieval()
            ).toBe(true);

            deleteStorage.mockImplementation(() => {
                throw new Error("Deletion failed");
            });

            writeStorage.mockImplementation(() => {
                throw new Error("Write failed");
            });

            expect(
                consent.automaticRetrieval.revoke()
            ).toBe(false);

            await consent.synchroniseAutomaticRetrieval();

            expect(
                consent.automaticRetrieval.isEnabled()
            ).toBe(false);

            expect(
                await consent.hasAutomaticRetrievalConsent()
            ).toBe(false);

            expect(
                consent.getCurrentAutomaticConsentGrantId(
                    TEST_FINGERPRINT
                )
            ).toBeNull();
        });

        it("creates a new grant following failed revocation and explicit reauthorisation", async () => {
            expect(
                await consent.enableAutomaticRetrieval()
            ).toBe(true);

            const originalGrant =
                consent.getCurrentAutomaticConsentGrantId(
                    TEST_FINGERPRINT
                );

            deleteStorage.mockImplementationOnce(() => {
                throw new Error("Deletion failed");
            });

            expect(
                consent.automaticRetrieval.revoke()
            ).toBe(false);

            expect(
                await consent.enableAutomaticRetrieval()
            ).toBe(true);

            const replacementGrant =
                consent.getCurrentAutomaticConsentGrantId(
                    TEST_FINGERPRINT
                );

            expect(
                isConsentGrantId(replacementGrant)
            ).toBe(true);

            expect(replacementGrant)
                .not.toBe(originalGrant);

            expect(
                await consent.hasAutomaticRetrievalConsent()
            ).toBe(true);
        });

        it("allows a successful revocation retry after storage recovers", async () => {
            expect(
                await consent.enableAutomaticRetrieval()
            ).toBe(true);

            deleteStorage.mockImplementationOnce(() => {
                throw new Error("Deletion failed");
            });

            expect(
                consent.automaticRetrieval.revoke()
            ).toBe(false);

            expect(
                consent.automaticRetrieval.revoke()
            ).toBe(true);

            await consent.synchroniseAutomaticRetrieval();

            expect(
                consent.automaticRetrieval.isEnabled()
            ).toBe(false);

            expect(
                storage.has(
                    consent.AUTOMATIC_CONSENT_STORAGE
                )
            ).toBe(false);
        });
    });
});

describe("Automatic retrieval synchronisation", () => {
    it("preserves valid consent during synchronisation", async () => {
        expect(
            await consent.enableAutomaticRetrieval()
        ).toBe(true);

        const originalGrant =
            consent.getCurrentAutomaticConsentGrantId(
                TEST_FINGERPRINT
            );

        await consent.synchroniseAutomaticRetrieval();

        expect(
            consent.automaticRetrieval.isEnabled()
        ).toBe(true);

        expect(
            consent.getCurrentAutomaticConsentGrantId(
                TEST_FINGERPRINT
            )
        ).toBe(originalGrant);
    });

    it("rejects mismatched credentials during synchronisation", async () => {
        await consent.enableAutomaticRetrieval();

        mocks.getKey.mockReturnValue("test-key-b");
        mocks.getRevision.mockReturnValue(1);

        mocks.fingerprint.mockResolvedValue(
            OTHER_FINGERPRINT
        );

        await consent.synchroniseAutomaticRetrieval();

        expect(
            consent.automaticRetrieval.isEnabled()
        ).toBe(false);
    });

    it("notifies subscribers when failed revocation blocks local access", async () => {
        await consent.enableAutomaticRetrieval();

        const listener = vi.fn();

        const unsubscribe =
            consent.automaticRetrieval.subscribe(listener);

        deleteStorage.mockImplementation(() => {
            throw new Error("Deletion failed");
        });

        expect(
            consent.automaticRetrieval.revoke()
        ).toBe(false);

        expect(listener)
            .toHaveBeenCalledWith(false, "local");

        unsubscribe();
    });
});

