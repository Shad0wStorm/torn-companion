import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import {
    PlayerSnapshotCache
} from "../src/core/player/cache/player-snapshot-cache";

import {
    createPlayerSnapshot,
    TEST_TIMESTAMP,
    TEST_FINGERPRINT,
    OTHER_FINGERPRINT
} from "./fixtures/player-snapshot";

import type {
    PersistentPlayerSnapshot
} from "../src/types/player-state";

function createCache(
    initialValue: unknown = null
) {
    let stored: unknown = initialValue;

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

    const cache = new PlayerSnapshotCache(
        storage,
        () => TEST_TIMESTAMP
    );

    return {
        cache,
        storage
    };
}

describe("Persistent player snapshot storage", () => {
    it("returns null when no snapshot exists", () => {
        const { cache } = createCache();

        expect(
            cache.load(TEST_FINGERPRINT)
        ).toBeNull();
    });

    it("saves a valid fresh snapshot", () => {
        const { cache, storage } =
            createCache();

        const snapshot = createPlayerSnapshot();

        expect(
            cache.save(snapshot)
        ).toBe(true);

        expect(storage.write)
            .toHaveBeenCalledWith(snapshot);
    });

    it("restores a previously saved snapshot", () => {
        const { cache } = createCache();

        const snapshot = createPlayerSnapshot();

        cache.save(snapshot);

        expect(
            cache.load(TEST_FINGERPRINT)
        ).toEqual({
            snapshot,
            freshness: "fresh",
            ageMs: 0
        });
    });

    it("preserves the original retrieval timestamps", () => {
        const { cache } = createCache(
            createPlayerSnapshot(
                TEST_TIMESTAMP - 15000
            )
        );

        const result =
            cache.load(TEST_FINGERPRINT);

        expect(result?.snapshot.bars.fetchedAt)
            .toBe(TEST_TIMESTAMP - 15000);

        expect(result?.snapshot.chain.fetchedAt)
            .toBe(TEST_TIMESTAMP - 15000);
    });

    it("restores stale snapshots", () => {
        const { cache } = createCache(
            createPlayerSnapshot(
                TEST_TIMESTAMP - 60000
            )
        );

        expect(
            cache.load(TEST_FINGERPRINT)
        ).toMatchObject({
            freshness: "stale",
            ageMs: 60000
        });
    });

    it("rejects expired snapshots", () => {
        const { cache } = createCache(
            createPlayerSnapshot(
                TEST_TIMESTAMP - 300000
            )
        );

        expect(
            cache.load(TEST_FINGERPRINT)
        ).toBeNull();
    });

    it("rejects snapshots from different credentials", () => {
        const { cache } = createCache(
            createPlayerSnapshot(
                TEST_TIMESTAMP,
                OTHER_FINGERPRINT
            )
        );

        expect(
            cache.load(TEST_FINGERPRINT)
        ).toBeNull();
    });

    it("rejects invalid requested fingerprints", () => {
        const { cache } = createCache(
            createPlayerSnapshot()
        );

        expect(
            cache.load("invalid")
        ).toBeNull();
    });

    it("rejects corrupted stored data", () => {
        const { cache } = createCache({
            invalid: true
        });

        expect(
            cache.load(TEST_FINGERPRINT)
        ).toBeNull();
    });

    it("rejects future timestamps", () => {
        const { cache } = createCache(
            createPlayerSnapshot(
                TEST_TIMESTAMP + 1000
            )
        );

        expect(
            cache.load(TEST_FINGERPRINT)
        ).toBeNull();
    });

    it("rejects saving invalid snapshots", () => {
        const { cache, storage } =
            createCache();

        const snapshot = createPlayerSnapshot();

        snapshot.schemaVersion = 999;

        expect(
            cache.save(snapshot)
        ).toBe(false);

        expect(storage.write)
            .not.toHaveBeenCalled();
    });

    it("rejects saving stale snapshots", () => {
        const { cache, storage } =
            createCache();

        expect(
            cache.save(
                createPlayerSnapshot(
                    TEST_TIMESTAMP - 30000
                )
            )
        ).toBe(false);

        expect(storage.write)
            .not.toHaveBeenCalled();
    });

    it("rejects saving expired snapshots", () => {
        const { cache } = createCache();

        expect(
            cache.save(
                createPlayerSnapshot(
                    TEST_TIMESTAMP - 300000
                )
            )
        ).toBe(false);
    });

    it("does not overwrite newer snapshots", () => {
        const { cache, storage } = createCache(
            createPlayerSnapshot()
        );

        expect(
            cache.save(
                createPlayerSnapshot(
                    TEST_TIMESTAMP - 10000
                )
            )
        ).toBe(false);

        expect(storage.write)
            .not.toHaveBeenCalled();
    });

    it("replaces older snapshots with newer data", () => {
        const { cache } = createCache(
            createPlayerSnapshot(
                TEST_TIMESTAMP - 10000
            )
        );

        expect(
            cache.save(
                createPlayerSnapshot()
            )
        ).toBe(true);

        expect(
            cache.load(TEST_FINGERPRINT)?.ageMs
        ).toBe(0);
    });

    it("does not expose mutable stored data", () => {
        const { cache } = createCache(
            createPlayerSnapshot()
        );

        const result =
            cache.load(TEST_FINGERPRINT)!;

        result.snapshot.bars.bars.energy.current =
            999;

        expect(
            cache.load(TEST_FINGERPRINT)
                ?.snapshot.bars.bars.energy.current
        ).toBe(205);
    });

    it("does not retain mutable input references", () => {
        const { cache } = createCache();

        const snapshot = createPlayerSnapshot();

        cache.save(snapshot);

        snapshot.bars.bars.energy.current = 999;

        expect(
            cache.load(TEST_FINGERPRINT)
                ?.snapshot.bars.bars.energy.current
        ).toBe(205);
    });

    it("clears stored snapshots", () => {
        const { cache, storage } = createCache(
            createPlayerSnapshot()
        );

        expect(cache.clear()).toBe(true);

        expect(storage.remove)
            .toHaveBeenCalledOnce();

        expect(
            cache.load(TEST_FINGERPRINT)
        ).toBeNull();
    });

    it("handles storage read failures", () => {
        const { cache, storage } =
            createCache();

        storage.read.mockImplementation(() => {
            throw new Error("Storage unavailable");
        });

        expect(
            cache.load(TEST_FINGERPRINT)
        ).toBeNull();
    });

    it("handles storage write failures", () => {
        const { cache, storage } =
            createCache();

        storage.write.mockImplementation(() => {
            throw new Error("Storage unavailable");
        });

        expect(
            cache.save(createPlayerSnapshot())
        ).toBe(false);
    });

    it("handles storage removal failures", () => {
        const { cache, storage } =
            createCache();

        storage.remove.mockImplementation(() => {
            throw new Error("Storage unavailable");
        });

        expect(cache.clear()).toBe(false);
    });

    it("prunes expired snapshots", () => {
        const { cache, storage } = createCache(
            createPlayerSnapshot(
                TEST_TIMESTAMP - 300000
            )
        );

        expect(cache.prune()).toBe(true);

        expect(storage.remove)
            .toHaveBeenCalledOnce();
    });

    it("preserves fresh snapshots during pruning", () => {
        const { cache, storage } = createCache(
            createPlayerSnapshot()
        );

        expect(cache.prune()).toBe(true);

        expect(storage.remove)
            .not.toHaveBeenCalled();
    });

    it("preserves stale snapshots during pruning", () => {
        const { cache, storage } = createCache(
            createPlayerSnapshot(
                TEST_TIMESTAMP - 60000
            )
        );

        expect(cache.prune()).toBe(true);

        expect(storage.remove)
            .not.toHaveBeenCalled();
    });

    it("prunes corrupted snapshots", () => {
        const { cache, storage } = createCache({
            invalid: true
        });

        expect(cache.prune()).toBe(true);

        expect(storage.remove)
            .toHaveBeenCalledOnce();
    });

    it("prunes snapshots with future timestamps", () => {
        const { cache, storage } = createCache(
            createPlayerSnapshot(
                TEST_TIMESTAMP + 1000
            )
        );

        expect(cache.prune()).toBe(true);

        expect(storage.remove)
            .toHaveBeenCalledOnce();
    });

    it("handles pruning when no snapshot exists", () => {
        const { cache, storage } = createCache();

        expect(cache.prune()).toBe(true);

        expect(storage.remove)
            .not.toHaveBeenCalled();
    });

    it("handles pruning storage failures", () => {
        const { cache, storage } = createCache();

        storage.read.mockImplementation(() => {
            throw new Error("Storage unavailable");
        });

        expect(cache.prune()).toBe(false);
    });

    it("replaces invalid future snapshots with fresh data", () => {
        const { cache, storage } = createCache(
            createPlayerSnapshot(
                TEST_TIMESTAMP + 1000
            )
        );

        const snapshot = createPlayerSnapshot();

        expect(cache.save(snapshot)).toBe(true);

        expect(storage.remove)
            .toHaveBeenCalledOnce();

        expect(storage.write)
            .toHaveBeenCalledWith(snapshot);
    });

    it("replaces expired snapshots with fresh data", () => {
        const { cache, storage } = createCache(
            createPlayerSnapshot(
                TEST_TIMESTAMP - 300000
            )
        );

        const snapshot = createPlayerSnapshot();

        expect(cache.save(snapshot)).toBe(true);

        expect(storage.remove)
            .toHaveBeenCalledOnce();

        expect(storage.write)
            .toHaveBeenCalledWith(snapshot);
    });

    it("rejects saves when expired data cannot be removed", () => {
        const { cache, storage } = createCache(
            createPlayerSnapshot(
                TEST_TIMESTAMP - 300000
            )
        );

        storage.remove.mockImplementation(() => {
            throw new Error("Removal failed");
        });

        expect(
            cache.save(createPlayerSnapshot())
        ).toBe(false);

        expect(storage.write)
            .not.toHaveBeenCalled();
    });
});