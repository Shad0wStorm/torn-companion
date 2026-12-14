// @vitest-environment jsdom

import {
    describe,
    it,
    expect
} from "vitest";

import {
    createCachedDataIndicator
} from "../src/ui/components/cached-data-indicator";

import type {
    PlayerDataState,
    PlayerDataOrigin
} from "../src/types/player-state";

import {
    createPlayerSnapshot
} from "./fixtures/player-snapshot";

function createState(
    origin?: PlayerDataOrigin
): PlayerDataState {
    const snapshot = createPlayerSnapshot();

    return {
        status: "ready",
        bars: snapshot.bars,
        chain: snapshot.chain,
        error: null,
        origin
    };
}

describe("Cached data indicator", () => {
    it("is visible when displaying cached data", () => {
        const indicator =
            createCachedDataIndicator(
                createState("cache")
            );

        expect(indicator.hidden).toBe(false);
    });

    it("displays the cached data message", () => {
        const indicator =
            createCachedDataIndicator(
                createState("cache")
            );

        expect(indicator.textContent).toBe(
            "Cached data — awaiting live refresh."
        );
    });

    it("is hidden when displaying live data", () => {
        const indicator =
            createCachedDataIndicator(
                createState("live")
            );

        expect(indicator.hidden).toBe(true);
    });

    it("is hidden when no data origin is specified", () => {
        const indicator =
            createCachedDataIndicator(
                createState()
            );

        expect(indicator.hidden).toBe(true);
    });

    it("applies the cached data indicator CSS class", () => {
        const indicator =
            createCachedDataIndicator(
                createState("cache")
            );

        expect(
            indicator.classList.contains(
                "tc-cached-data-indicator"
            )
        ).toBe(true);
    });
});