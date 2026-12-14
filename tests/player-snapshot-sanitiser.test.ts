import {
    describe,
    it,
    expect
} from "vitest";

import {
    sanitisePlayerSnapshot
} from "../src/core/player/cache/player-snapshot-sanitiser";

import {
    createPlayerSnapshot
} from "./fixtures/player-snapshot";

describe("Player snapshot sanitiser", () => {
    it("preserves all supported snapshot fields", () => {
        const snapshot = createPlayerSnapshot();

        expect(
            sanitisePlayerSnapshot(snapshot)
        ).toEqual(snapshot);
    });

    it("removes unexpected top-level properties", () => {
        const snapshot = {
            ...createPlayerSnapshot(),
            unexpected: "test-value"
        };

        expect(
            sanitisePlayerSnapshot(snapshot)
        ).not.toHaveProperty("unexpected");
    });

    it("removes unexpected resource properties", () => {
        const snapshot = createPlayerSnapshot();

        const energy = {
            ...snapshot.bars.bars.energy,
            unexpected: "test-value"
        };

        snapshot.bars.bars.energy = energy;

        const result =
            sanitisePlayerSnapshot(snapshot);

        expect(result.bars.bars.energy)
            .not.toHaveProperty("unexpected");
    });

    it("removes unexpected chain properties", () => {
        const snapshot = createPlayerSnapshot();

        const chain = {
            ...snapshot.chain.chain,
            unexpected: "test-value"
        };

        snapshot.chain.chain = chain;

        const result =
            sanitisePlayerSnapshot(snapshot);

        expect(result.chain.chain)
            .not.toHaveProperty("unexpected");
    });

    it("preserves original retrieval timestamps", () => {
        const snapshot = createPlayerSnapshot();

        const result =
            sanitisePlayerSnapshot(snapshot);

        expect(result.bars.fetchedAt)
            .toBe(snapshot.bars.fetchedAt);

        expect(result.chain.fetchedAt)
            .toBe(snapshot.chain.fetchedAt);
    });

    it("does not retain mutable resource references", () => {
        const snapshot = createPlayerSnapshot();

        const result =
            sanitisePlayerSnapshot(snapshot);

        result.bars.bars.energy.current = 0;

        expect(snapshot.bars.bars.energy.current)
            .toBe(205);
    });

    it("does not retain mutable regeneration references", () => {
        const snapshot = createPlayerSnapshot();

        const result =
            sanitisePlayerSnapshot(snapshot);

        result.bars.bars.energy.regeneration!
            .increment = 999;

        expect(
            snapshot.bars.bars.energy.regeneration!
                .increment
        ).toBe(5);
    });

    it("supports resources without regeneration data", () => {
        const snapshot = createPlayerSnapshot();

        const result =
            sanitisePlayerSnapshot(snapshot);

        expect(result.bars.bars.happy.regeneration)
            .toBeUndefined();
    });

    it("preserves the original consent grant identifier", () => {
        const snapshot = createPlayerSnapshot();

        const result =
            sanitisePlayerSnapshot(snapshot);

        expect(result.consentGrantId)
            .toBe(snapshot.consentGrantId);
    });

    it("does not persist additional consent metadata", () => {
        const snapshot = {
            ...createPlayerSnapshot(),

            consentMetadata: {
                enabled: true,
                grantedAt: 1000000
            }
        };

        const result =
            sanitisePlayerSnapshot(snapshot);

        expect(result)
            .not.toHaveProperty("consentMetadata");
    });

    it("does not persist raw API credentials", () => {
        const snapshot = {
            ...createPlayerSnapshot(),

            apiKey: "test-only-key"
        };

        const result =
            sanitisePlayerSnapshot(snapshot);

        expect(result)
            .not.toHaveProperty("apiKey");
    });
});