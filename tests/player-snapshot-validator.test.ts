import {
    describe,
    it,
    expect
} from "vitest";

import {
    isCredentialFingerprint,
    isPersistentPlayerSnapshot
} from "../src/core/player/cache/player-snapshot-validator";

import {
    createPlayerSnapshot,
    TEST_FINGERPRINT
} from "./fixtures/player-snapshot";

describe("Credential fingerprint validation", () => {
    it("accepts a valid fingerprint", () => {
        expect(
            isCredentialFingerprint(
                TEST_FINGERPRINT
            )
        ).toBe(true);
    });

    it.each([
        null,
        undefined,
        123,
        "",
        "a".repeat(63),
        "a".repeat(65),
        "g".repeat(64),
        "A".repeat(64)
    ])("rejects invalid fingerprints: %s", value => {
        expect(
            isCredentialFingerprint(value)
        ).toBe(false);
    });
});

describe("Persistent player snapshot validation", () => {
    it("accepts a valid snapshot", () => {
        expect(
            isPersistentPlayerSnapshot(
                createPlayerSnapshot()
            )
        ).toBe(true);
    });

    it.each([
        null,
        undefined,
        [],
        {},
        "invalid",
        123
    ])("rejects invalid snapshot structures: %j", value => {
        expect(
            isPersistentPlayerSnapshot(value)
        ).toBe(false);
    });

    it("rejects unsupported schema versions", () => {
        const snapshot = createPlayerSnapshot();

        snapshot.schemaVersion = 999;

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(false);
    });

    it("rejects invalid credential fingerprints", () => {
        const snapshot = createPlayerSnapshot();

        snapshot.credentialFingerprint =
            "invalid";

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(false);
    });

    it("accepts over-capacity resources", () => {
        const snapshot = createPlayerSnapshot();

        snapshot.bars.bars.energy.current = 500;

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(true);
    });

    it("accepts resources without regeneration information", () => {
        const snapshot = createPlayerSnapshot();

        delete snapshot.bars.bars.energy.regeneration;

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(true);
    });

    it("rejects negative resource amounts", () => {
        const snapshot = createPlayerSnapshot();

        snapshot.bars.bars.energy.current = -1;

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(false);
    });

    it("rejects zero maximum capacity", () => {
        const snapshot = createPlayerSnapshot();

        snapshot.bars.bars.energy.maximum = 0;

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(false);
    });

    it("rejects non-finite resource amounts", () => {
        const snapshot = createPlayerSnapshot();

        snapshot.bars.bars.energy.current =
            Infinity;

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(false);
    });

    it("rejects invalid regeneration increments", () => {
        const snapshot = createPlayerSnapshot();

        snapshot.bars.bars.energy.regeneration!
            .increment = 0;

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(false);
    });

    it("rejects invalid regeneration intervals", () => {
        const snapshot = createPlayerSnapshot();

        snapshot.bars.bars.energy.regeneration!
            .intervalSeconds = 0;

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(false);
    });

    it("rejects ticks exceeding the regeneration interval", () => {
        const snapshot = createPlayerSnapshot();

        snapshot.bars.bars.energy.regeneration!
            .nextTickSeconds = 601;

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(false);
    });

    it("rejects negative full time", () => {
        const snapshot = createPlayerSnapshot();

        snapshot.bars.bars.energy.regeneration!
            .fullTimeSeconds = -1;

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(false);
    });

    it("rejects invalid resource timestamps", () => {
        const snapshot = createPlayerSnapshot();

        snapshot.bars.fetchedAt = -1;

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(false);
    });

    it("rejects invalid chain timestamps", () => {
        const snapshot = createPlayerSnapshot();

        snapshot.chain.fetchedAt = NaN;

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(false);
    });

    it("accepts an inactive chain", () => {
        const snapshot = createPlayerSnapshot();

        snapshot.chain.chain.current = 0;

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(true);
    });

    it("rejects negative chain hits", () => {
        const snapshot = createPlayerSnapshot();

        snapshot.chain.chain.current = -1;

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(false);
    });

    it("rejects fractional chain hits", () => {
        const snapshot = createPlayerSnapshot();

        snapshot.chain.chain.current = 10.5;

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(false);
    });

    it("rejects missing resources", () => {
        const snapshot = createPlayerSnapshot();

        const invalidSnapshot = {
            ...snapshot,

            bars: {
                ...snapshot.bars,

                bars: {
                    energy: snapshot.bars.bars.energy
                }
            }
        };

        expect(
            isPersistentPlayerSnapshot(
                invalidSnapshot
            )
        ).toBe(false);
    });

    it("rejects missing chain information", () => {
        const snapshot = createPlayerSnapshot();

        expect(
            isPersistentPlayerSnapshot({
                ...snapshot,
                chain: undefined
            })
        ).toBe(false);
    });

    it("rejects legacy version 1 snapshots", () => {
        const snapshot = {
            ...createPlayerSnapshot(),
            schemaVersion: 1
        };

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(false);
    });

    it("rejects snapshots without a consent grant", () => {
        const {
            consentGrantId,
            ...snapshot
        } = createPlayerSnapshot();

        expect(
            isPersistentPlayerSnapshot(snapshot)
        ).toBe(false);
    });

    it.each([
        null,
        undefined,
        "",
        123,
        {},
        "invalid-grant",
        "11111111-1111-1111-8111-111111111111",
        "11111111-1111-4111-1111-111111111111"
    ])(
        "rejects invalid snapshot consent grants: %j",
        consentGrantId => {
            const snapshot = {
                ...createPlayerSnapshot(),
                consentGrantId
            };

            expect(
                isPersistentPlayerSnapshot(snapshot)
            ).toBe(false);
        }
    );
});