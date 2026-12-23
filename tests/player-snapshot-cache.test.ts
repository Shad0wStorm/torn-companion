import { describe, it, expect } from "vitest";
import type { PersistentPlayerSnapshot } from "../src/types/player-state";
import { getSnapshotAge, getSnapshotFreshness } from "../src/core/player/cache/player-snapshot-cache";
import { PLAYER_CACHE_POLICIES } from "../src/core/player/cache/player-cache-policies";
import { TEST_CONSENT_GRANT_ID } from "./fixtures/player-snapshot";

const NOW = 1000000;

function createSnapshot(
    barsFetchedAt: number = NOW,
    chainFetchedAt: number = NOW
): PersistentPlayerSnapshot {
    return {
        schemaVersion:
            PLAYER_CACHE_POLICIES.SCHEMA_VERSION,

        credentialFingerprint:
            "a".repeat(64),

        consentGrantId:
            TEST_CONSENT_GRANT_ID,

        bars: {
            fetchedAt: barsFetchedAt,

            bars: {
                energy: {
                    current: 125,
                    maximum: 150
                },

                nerve: {
                    current: 19,
                    maximum: 61
                },

                happy: {
                    current: 3450,
                    maximum: 3450
                },

                life: {
                    current: 3337,
                    maximum: 3337
                }
            }
        },

        chain: {
            fetchedAt: chainFetchedAt,

            chain: {
                id: 0,
                current: 0,
                maximum: 10
            }
        }
    };
}

describe("Player snapshot age", () => {
    it("returns zero for a new snapshot", () => {
        expect(
            getSnapshotAge(
                createSnapshot(),
                NOW
            )
        ).toBe(0);
    });

    it("calculates snapshot age", () => {
        expect(
            getSnapshotAge(
                createSnapshot(
                    NOW - 15000,
                    NOW - 15000
                ),
                NOW
            )
        ).toBe(15000);
    });

    it("uses the oldest resource timestamp", () => {
        expect(
            getSnapshotAge(
                createSnapshot(
                    NOW - 20000,
                    NOW - 10000
                ),
                NOW
            )
        ).toBe(20000);
    });

    it("uses the oldest chain timestamp", () => {
        expect(
            getSnapshotAge(
                createSnapshot(
                    NOW - 10000,
                    NOW - 20000
                ),
                NOW
            )
        ).toBe(20000);
    });

    it.each([
        -1,
        NaN,
        Infinity,
        NOW + 1
    ])(
        "rejects invalid resource timestamps: %s",
        timestamp => {
            expect(() =>
                getSnapshotAge(
                    createSnapshot(
                        timestamp,
                        NOW
                    ),
                    NOW
                )
            ).toThrow();
        }
    );

    it.each([
        -1,
        NaN,
        Infinity,
        NOW + 1
    ])(
        "rejects invalid chain timestamps: %s",
        timestamp => {
            expect(() =>
                getSnapshotAge(
                    createSnapshot(
                        NOW,
                        timestamp
                    ),
                    NOW
                )
            ).toThrow();
        }
    );

    it.each([
        -1,
        NaN,
        Infinity
    ])(
        "rejects invalid current timestamps: %s",
        timestamp => {
            expect(() =>
                getSnapshotAge(
                    createSnapshot(),
                    timestamp
                )
            ).toThrow();
        }
    );
});

describe("Player snapshot freshness", () => {
    it.each([
        0,
        10000,
        29999
    ])(
        "recognises fresh snapshots: %s",
        age => {
            expect(
                getSnapshotFreshness(age)
            ).toBe("fresh");
        }
    );

    it.each([
        30000,
        60000,
        299999
    ])(
        "recognises stale snapshots: %s",
        age => {
            expect(
                getSnapshotFreshness(age)
            ).toBe("stale");
        }
    );

    it.each([
        300000,
        300001,
        600000
    ])(
        "recognises expired snapshots: %s",
        age => {
            expect(
                getSnapshotFreshness(age)
            ).toBe("expired");
        }
    );

    it.each([
        -1,
        NaN,
        Infinity
    ])(
        "rejects invalid snapshot ages: %s",
        age => {
            expect(() =>
                getSnapshotFreshness(age)
            ).toThrow();
        }
    );
});