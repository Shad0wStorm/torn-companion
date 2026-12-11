import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import {
    CredentialBoundCache
} from "../src/core/player/cache/credential-bound-cache";

import {
    PlayerSnapshotCache
} from "../src/core/player/cache/player-snapshot-cache";

import type {
    ExclusiveLock
} from "../src/core/concurrency/exclusive-lock";

import type {
    PersistentPlayerSnapshot
} from "../src/types/player-state";

import {
    createPlayerSnapshot,
    TEST_TIMESTAMP,
    TEST_FINGERPRINT,
    OTHER_FINGERPRINT
} from "./fixtures/player-snapshot";

function createService(
    initialValue: unknown = null
) {
    let stored: unknown = initialValue;

    let key: string | null = "test-key-a";

    let revision = 0;

    let consent = true;

    const credentials = {
        getKey: vi.fn(() => key),

        getRevision: vi.fn(() => revision)
    };

    const storage = {
        read: vi.fn(() => stored),

        write: vi.fn(
            (snapshot: PersistentPlayerSnapshot) => {
                stored = snapshot;
            }
        ),

        remove: vi.fn(() => {
            stored = null;
        })
    };

    const fingerprint = vi.fn(
        async (credential: string) => {
            return credential === "test-key-a"
                ? TEST_FINGERPRINT
                : OTHER_FINGERPRINT;
        }
    );

    const hasConsent = vi.fn(
        async () => consent
    );

    const hasCurrentConsent = vi.fn(
        (fingerprint: string) => {
            return (
                consent &&
                key !== null &&
                fingerprint === (
                    key === "test-key-a"
                        ? TEST_FINGERPRINT
                        : OTHER_FINGERPRINT
                )
            );
        }
    );

    const lock: ExclusiveLock = {
        async runExclusive<T>(
            action: () => T
        ): Promise<T | null> {
            return action();
        }
    };

    const cache = new PlayerSnapshotCache(
        storage,
        () => TEST_TIMESTAMP
    );

    const service = new CredentialBoundCache({
        credentials,
        fingerprint,
        hasConsent,
        hasCurrentConsent,
        cache,
        lock
    });

    return {
        service,
        storage,
        credentials,
        fingerprint,
        hasConsent,
        hasCurrentConsent,
        lock,

        setKey(value: string | null) {
            key = value;
            revision++;
        },

        setConsent(value: boolean) {
            consent = value;
        }
    };
}

describe("Credential-bound player cache", () => {
    it("captures the current credential context", async () => {
        const { service } = createService();

        expect(
            await service.captureContext()
        ).toEqual({
            fingerprint: TEST_FINGERPRINT,
            revision: 0,
            generation: 0
        });
    });

    it("does not expose the raw credential", async () => {
        const { service } = createService();

        const context =
            await service.captureContext();

        expect(
            JSON.stringify(context)
        ).not.toContain("test-key-a");
    });

    it("rejects context capture without credentials", async () => {
        const { service, setKey } =
            createService();

        setKey(null);

        expect(
            await service.captureContext()
        ).toBeNull();
    });

    it("rejects context capture without consent", async () => {
        const { service, setConsent } =
            createService();

        setConsent(false);

        expect(
            await service.captureContext()
        ).toBeNull();
    });

    it("handles fingerprint generation failures", async () => {
        const { service, fingerprint } =
            createService();

        fingerprint.mockRejectedValue(
            new Error("Fingerprint unavailable")
        );

        expect(
            await service.captureContext()
        ).toBeNull();
    });

    it("rejects credential changes during fingerprint generation", async () => {
        const {
            service,
            fingerprint,
            setKey
        } = createService();

        fingerprint.mockImplementation(
            async () => {
                setKey("test-key-b");

                return TEST_FINGERPRINT;
            }
        );

        expect(
            await service.captureContext()
        ).toBeNull();
    });

    it("restores snapshots for matching credentials", async () => {
        const { service } = createService(
            createPlayerSnapshot()
        );

        expect(
            await service.load()
        ).toMatchObject({
            freshness: "fresh",
            ageMs: 0
        });
    });

    it("rejects snapshots belonging to other credentials", async () => {
        const { service } = createService(
            createPlayerSnapshot(
                TEST_TIMESTAMP,
                OTHER_FINGERPRINT
            )
        );

        expect(
            await service.load()
        ).toBeNull();
    });

    it("does not restore data without consent", async () => {
        const { service, setConsent } =
            createService(
                createPlayerSnapshot()
            );

        setConsent(false);

        expect(
            await service.load()
        ).toBeNull();
    });

    it("saves snapshots with a valid context", async () => {
        const { service, storage } =
            createService();

        const context =
            (await service.captureContext())!;

        const snapshot = createPlayerSnapshot();

        expect(
            await service.save(
                context,
                snapshot.bars,
                snapshot.chain
            )
        ).toBe(true);

        expect(storage.write)
            .toHaveBeenCalledOnce();
    });

    it("rejects saves after credential replacement", async () => {
        const {
            service,
            storage,
            setKey
        } = createService();

        const context =
            (await service.captureContext())!;

        setKey("test-key-b");

        const snapshot = createPlayerSnapshot();

        expect(
            await service.save(
                context,
                snapshot.bars,
                snapshot.chain
            )
        ).toBe(false);

        expect(storage.write)
            .not.toHaveBeenCalled();
    });

    it("rejects saves after credential removal", async () => {
        const {
            service,
            storage,
            setKey
        } = createService();

        const context =
            (await service.captureContext())!;

        setKey(null);

        const snapshot = createPlayerSnapshot();

        expect(
            await service.save(
                context,
                snapshot.bars,
                snapshot.chain
            )
        ).toBe(false);

        expect(storage.write)
            .not.toHaveBeenCalled();
    });

    it("rejects saves after consent is revoked", async () => {
        const {
            service,
            storage,
            setConsent
        } = createService();

        const context =
            (await service.captureContext())!;

        setConsent(false);

        const snapshot = createPlayerSnapshot();

        expect(
            await service.save(
                context,
                snapshot.bars,
                snapshot.chain
            )
        ).toBe(false);

        expect(storage.write)
            .not.toHaveBeenCalled();
    });

    it("clears stored snapshots on invalidation", async () => {
        const { service, storage, setConsent } =
            createService(
                createPlayerSnapshot()
            );

        setConsent(false);

        expect(
            await service.invalidate()
        ).toBe(true);

        expect(storage.remove)
            .toHaveBeenCalledOnce();

        expect(
            await service.load()
        ).toBeNull();
    });

    it("rejects old contexts after invalidation", async () => {
        const { service, storage } =
            createService();

        const context =
            (await service.captureContext())!;

        await service.invalidate();

        const snapshot = createPlayerSnapshot();

        expect(
            await service.save(
                context,
                snapshot.bars,
                snapshot.chain
            )
        ).toBe(false);

        expect(storage.write)
            .not.toHaveBeenCalled();
    });

    it("rejects forged credential contexts", async () => {
        const { service, storage } =
            createService();

        const context = {
            fingerprint: TEST_FINGERPRINT,
            revision: 0,
            generation: 0
        };

        const snapshot = createPlayerSnapshot();

        expect(
            await service.save(
                context,
                snapshot.bars,
                snapshot.chain
            )
        ).toBe(false);

        expect(storage.write)
            .not.toHaveBeenCalled();
    });

    it("rejects saves when credentials change while waiting for the lock", async () => {
        const {
            service,
            storage,
            lock,
            setKey
        } = createService();

        const context =
            (await service.captureContext())!;

        lock.runExclusive = async function <T>(
            action: () => T
        ): Promise<T | null> {
            setKey("test-key-b");

            return action();
        };

        const snapshot = createPlayerSnapshot();

        expect(
            await service.save(
                context,
                snapshot.bars,
                snapshot.chain
            )
        ).toBe(false);

        expect(storage.write)
            .not.toHaveBeenCalled();
    });

    it("handles unavailable locks when loading", async () => {
        const { service, lock } =
            createService(
                createPlayerSnapshot()
            );

        lock.runExclusive = async () => null;

        expect(
            await service.load()
        ).toBeNull();
    });

    it("handles unavailable locks when saving", async () => {
        const { service, lock, storage } =
            createService();

        const context =
            (await service.captureContext())!;

        lock.runExclusive = async () => null;

        const snapshot = createPlayerSnapshot();

        expect(
            await service.save(
                context,
                snapshot.bars,
                snapshot.chain
            )
        ).toBe(false);

        expect(storage.write)
            .not.toHaveBeenCalled();
    });

    it("handles unavailable locks during invalidation", async () => {
        const { service, lock } =
            createService();

        lock.runExclusive = async () => null;

        expect(
            await service.invalidate()
        ).toBe(false);
    });

    it("rejects saves when consent is revoked while waiting for the lock", async () => {
        const {
            service,
            storage,
            lock,
            setConsent
        } = createService();

        const context =
            (await service.captureContext())!;

        lock.runExclusive = async function <T>(
            action: () => T
        ): Promise<T | null> {
            setConsent(false);

            return action();
        };

        const snapshot = createPlayerSnapshot();

        expect(
            await service.save(
                context,
                snapshot.bars,
                snapshot.chain
            )
        ).toBe(false);

        expect(storage.write)
            .not.toHaveBeenCalled();
    });

    it("rejects loads when consent is revoked while waiting for the lock", async () => {
        const {
            service,
            storage,
            lock,
            setConsent
        } = createService(
            createPlayerSnapshot()
        );

        lock.runExclusive = async function <T>(
            action: () => T
        ): Promise<T | null> {
            setConsent(false);

            return action();
        };

        expect(
            await service.load()
        ).toBeNull();

        expect(storage.read)
            .not.toHaveBeenCalled();
    });

    it("rejects contexts when consent changes during fingerprint generation", async () => {
        const {
            service,
            fingerprint,
            setConsent
        } = createService();

        fingerprint.mockImplementation(
            async () => {
                setConsent(false);

                return TEST_FINGERPRINT;
            }
        );

        expect(
            await service.captureContext()
        ).toBeNull();
    });

    it("rejects access when the synchronous consent check fails", async () => {
        const {
            service,
            hasCurrentConsent
        } = createService();

        hasCurrentConsent.mockReturnValue(false);

        expect(
            await service.captureContext()
        ).toBeNull();
    });

    it("handles synchronous consent storage failures", async () => {
        const {
            service,
            hasCurrentConsent,
            storage
        } = createService();

        const context =
            (await service.captureContext())!;

        hasCurrentConsent.mockImplementation(
            () => {
                throw new Error(
                    "Consent storage unavailable"
                );
            }
        );

        const snapshot = createPlayerSnapshot();

        expect(
            await service.save(
                context,
                snapshot.bars,
                snapshot.chain
            )
        ).toBe(false);

        expect(storage.write)
            .not.toHaveBeenCalled();
    });

    it("removes expired snapshots during restoration", async () => {
        const { service, storage } = createService(
            createPlayerSnapshot(
                TEST_TIMESTAMP - 300000
            )
        );

        expect(
            await service.load()
        ).toBeNull();

        expect(storage.remove)
            .toHaveBeenCalledOnce();
    });

    it("removes corrupted snapshots during restoration", async () => {
        const { service, storage } = createService({
            invalid: true
        });

        expect(
            await service.load()
        ).toBeNull();

        expect(storage.remove)
            .toHaveBeenCalledOnce();
    });

    it("does not perform maintenance without consent", async () => {
        const {
            service,
            storage,
            setConsent
        } = createService(
            createPlayerSnapshot(
                TEST_TIMESTAMP - 300000
            )
        );

        setConsent(false);

        expect(
            await service.load()
        ).toBeNull();

        expect(storage.read)
            .not.toHaveBeenCalled();

        expect(storage.remove)
            .not.toHaveBeenCalled();
    });

    it("preserves a snapshot with current consent", async () => {
        const {
            service,
            storage
        } = createService(
            createPlayerSnapshot()
        );

        expect(
            await service.invalidate()
        ).toBe(true);

        expect(storage.remove)
            .not.toHaveBeenCalled();
    });

    it("removes snapshots when consent is revoked", async () => {
        const {
            service,
            storage,
            setConsent
        } = createService(
            createPlayerSnapshot()
        );

        setConsent(false);

        expect(
            await service.invalidate()
        ).toBe(true);

        expect(storage.remove)
            .toHaveBeenCalled();
    });

    it("removes snapshots belonging to replaced credentials", async () => {
        const {
            service,
            storage,
            setKey
        } = createService(
            createPlayerSnapshot()
        );

        setKey("test-key-b");

        expect(
            await service.invalidate()
        ).toBe(true);

        expect(storage.remove)
            .toHaveBeenCalled();
    });

    it("rechecks consent when queued invalidation executes", async () => {
        const {
            service,
            storage,
            lock,
            setConsent
        } = createService(
            createPlayerSnapshot()
        );

        setConsent(false);

        lock.runExclusive = async <T>(
            action: () => T
        ): Promise<T | null> => {
            setConsent(true);

            return action();
        };

        expect(
            await service.invalidate()
        ).toBe(true);

        expect(storage.remove)
            .not.toHaveBeenCalled();
    });
});