import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest";

import {
    PlayerDataService
} from "../src/core/player/player-data-service";

import type {
    CachedPlayerSnapshot
} from "../src/types/player-state";

import {
    createPlayerSnapshot,
    TEST_TIMESTAMP
} from "./fixtures/player-snapshot";

function createService() {
    const snapshot = createPlayerSnapshot();

    const source = {
        getPlayerBars: vi.fn(
            async () => snapshot.bars
        ),

        getPlayerChain: vi.fn(
            async () => snapshot.chain
        )
    };

    const service = new PlayerDataService(source);

    return {
        service,
        source,
        snapshot
    };
}

function createCachedSnapshot(
    fetchedAt: number = TEST_TIMESTAMP
): CachedPlayerSnapshot {
    const ageMs = TEST_TIMESTAMP - fetchedAt;

    return {
        snapshot: createPlayerSnapshot(fetchedAt),

        freshness: ageMs >= 30000
            ? "stale"
            : "fresh",

        ageMs
    };
}

describe("Player data restoration", () => {
    beforeEach(() => {
        vi.spyOn(Date, "now")
            .mockReturnValue(TEST_TIMESTAMP);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("restores a valid cached snapshot", async () => {
        const { service } = createService();

        expect(
            await service.restore(
                async () => createCachedSnapshot()
            )
        ).toBe(true);

        expect(service.getState()).toMatchObject({
            status: "ready",
            origin: "cache",
            error: null
        });
    });

    it("restores player resources", async () => {
        const { service, snapshot } =
            createService();

        await service.restore(
            async () => createCachedSnapshot()
        );

        expect(service.getState().bars)
            .toEqual(snapshot.bars);
    });

    it("restores faction chain information", async () => {
        const { service, snapshot } =
            createService();

        await service.restore(
            async () => createCachedSnapshot()
        );

        expect(service.getState().chain)
            .toEqual(snapshot.chain);
    });

    it("does not make API requests during restoration", async () => {
        const { service, source } =
            createService();

        await service.restore(
            async () => createCachedSnapshot()
        );

        expect(source.getPlayerBars)
            .not.toHaveBeenCalled();

        expect(source.getPlayerChain)
            .not.toHaveBeenCalled();
    });

    it("preserves original retrieval timestamps", async () => {
        const { service } = createService();

        const fetchedAt =
            TEST_TIMESTAMP - 15000;

        await service.restore(
            async () => createCachedSnapshot(fetchedAt)
        );

        expect(
            service.getState().bars?.fetchedAt
        ).toBe(fetchedAt);

        expect(
            service.getState().chain?.fetchedAt
        ).toBe(fetchedAt);
    });

    it("restores stale but unexpired snapshots", async () => {
        const { service } = createService();

        expect(
            await service.restore(
                async () => createCachedSnapshot(
                    TEST_TIMESTAMP - 60000
                )
            )
        ).toBe(true);

        expect(service.getState().origin)
            .toBe("cache");
    });

    it("rejects expired snapshots", async () => {
        const { service } = createService();

        expect(
            await service.restore(
                async () => createCachedSnapshot(
                    TEST_TIMESTAMP - 300000
                )
            )
        ).toBe(false);

        expect(service.getState().status)
            .toBe("idle");
    });

    it("rejects snapshots with future timestamps", async () => {
        const { service } = createService();

        expect(
            await service.restore(
                async () => createCachedSnapshot(
                    TEST_TIMESTAMP + 1000
                )
            )
        ).toBe(false);
    });

    it("handles missing snapshots", async () => {
        const { service } = createService();

        expect(
            await service.restore(
                async () => null
            )
        ).toBe(false);

        expect(service.getState().status)
            .toBe("idle");
    });

    it("handles restoration failures", async () => {
        const { service } = createService();

        expect(
            await service.restore(async () => {
                throw new Error(
                    "Storage unavailable"
                );
            })
        ).toBe(false);

        expect(service.getState().status)
            .toBe("idle");
    });

    it("notifies existing player state subscribers", async () => {
        const { service } = createService();

        const listener = vi.fn();

        const unsubscribe =
            service.subscribe(listener);

        await service.restore(
            async () => createCachedSnapshot()
        );

        expect(listener).toHaveBeenCalledWith(
            expect.objectContaining({
                status: "ready",
                origin: "cache"
            })
        );

        unsubscribe();
    });

    it("does not overwrite existing live data", async () => {
        const { service } = createService();

        await service.refresh();

        expect(
            await service.restore(
                async () => createCachedSnapshot()
            )
        ).toBe(false);

        expect(service.getState().origin)
            .toBe("live");
    });

    it("does not restore while an API request is running", async () => {
        const { service } = createService();

        const request = service.refresh();

        expect(
            await service.restore(
                async () => createCachedSnapshot()
            )
        ).toBe(false);

        await request;

        expect(service.getState().origin)
            .toBe("live");
    });

    it("rejects restoration after player data is cleared", async () => {
        const { service } = createService();

        expect(
            await service.restore(async () => {
                service.clear();

                return createCachedSnapshot();
            })
        ).toBe(false);

        expect(service.getState().status)
            .toBe("idle");
    });

    it("rejects restoration when live retrieval starts during loading", async () => {
        const { service } = createService();

        expect(
            await service.restore(async () => {
                await service.refresh();

                return createCachedSnapshot();
            })
        ).toBe(false);

        expect(service.getState().origin)
            .toBe("live");
    });

    it("replaces cached data with live API data", async () => {
        const { service } = createService();

        await service.restore(
            async () => createCachedSnapshot(
                TEST_TIMESTAMP - 15000
            )
        );

        expect(service.getState().origin)
            .toBe("cache");

        await service.refresh();

        expect(service.getState().origin)
            .toBe("live");

        expect(
            service.getState().bars?.fetchedAt
        ).toBe(TEST_TIMESTAMP);
    });

    it("clears the cached origin when player data is cleared", async () => {
        const { service } = createService();

        await service.restore(
            async () => createCachedSnapshot()
        );

        service.clear();

        expect(service.getState().origin)
            .toBeUndefined();

        expect(service.getState().bars)
            .toBeNull();

        expect(service.getState().chain)
            .toBeNull();
    });

    it("protects restored data from external mutation", async () => {
        const { service } = createService();

        const cached = createCachedSnapshot();

        await service.restore(
            async () => cached
        );

        cached.snapshot.bars.bars.energy.current = 0;

        expect(
            service.getState().bars?.bars.energy.current
        ).toBe(205);
    });

    it("rejects duplicate restoration attempts", async () => {
        const { service } = createService();

        const results = await Promise.all([
            service.restore(
                async () => createCachedSnapshot()
            ),

            service.restore(
                async () => createCachedSnapshot()
            )
        ]);

        expect(results.filter(Boolean))
            .toHaveLength(1);
    });

    it("rejects snapshots that expire during loading", async () => {
        const { service } = createService();

        const cached = createCachedSnapshot(
            TEST_TIMESTAMP - 299999
        );

        expect(
            await service.restore(async () => {
                vi.mocked(Date.now)
                    .mockReturnValue(
                        TEST_TIMESTAMP + 1
                    );

                return cached;
            })
        ).toBe(false);
    });

    it("retains fresh cached information", async () => {
        const { service } = createService();

        await service.restore(
            async () => createCachedSnapshot()
        );

        expect(
            service.expireCachedData(
                TEST_TIMESTAMP + 10000
            )
        ).toBe(false);

        expect(service.getState().origin)
            .toBe("cache");
    });

    it("retains stale but unexpired information", async () => {
        const { service } = createService();

        await service.restore(
            async () => createCachedSnapshot()
        );

        expect(
            service.expireCachedData(
                TEST_TIMESTAMP + 299999
            )
        ).toBe(false);

        expect(service.getState().status)
            .toBe("ready");
    });

    it("clears cached information at the expiry boundary", async () => {
        const { service } = createService();

        await service.restore(
            async () => createCachedSnapshot()
        );

        expect(
            service.expireCachedData(
                TEST_TIMESTAMP + 300000
            )
        ).toBe(true);

        expect(service.getState().status)
            .toBe("idle");

        expect(service.getState().bars)
            .toBeNull();

        expect(service.getState().chain)
            .toBeNull();
    });

    it("notifies subscribers when cached data expires", async () => {
        const { service } = createService();

        await service.restore(
            async () => createCachedSnapshot()
        );

        const listener = vi.fn();

        const unsubscribe =
            service.subscribe(listener);

        service.expireCachedData(
            TEST_TIMESTAMP + 300000
        );

        expect(listener).toHaveBeenCalledWith(
            expect.objectContaining({
                status: "idle",
                bars: null,
                chain: null
            })
        );

        unsubscribe();
    });

    it("does not expire live player information", async () => {
        const { service } = createService();

        await service.refresh();

        expect(
            service.expireCachedData(
                TEST_TIMESTAMP + 600000
            )
        ).toBe(false);

        expect(service.getState().origin)
            .toBe("live");
    });

    it("does nothing when player data is idle", () => {
        const { service } = createService();

        expect(
            service.expireCachedData()
        ).toBe(false);

        expect(service.getState().status)
            .toBe("idle");
    });

    it("accepts newer cached snapshots when enabled", async () => {
        const { service, source } = createService();

        await service.restore(
            async () => createCachedSnapshot(
                TEST_TIMESTAMP - 15000
            )
        );

        expect(
            await service.restore(
                async () => createCachedSnapshot(),
                true
            )
        ).toBe(true);

        expect(service.getState().bars?.fetchedAt)
            .toBe(TEST_TIMESTAMP);

        expect(service.getState().chain?.fetchedAt)
            .toBe(TEST_TIMESTAMP);

        expect(service.getState().origin)
            .toBe("cache");

        expect(source.getPlayerBars)
            .not.toHaveBeenCalled();

        expect(source.getPlayerChain)
            .not.toHaveBeenCalled();
    });

    it("rejects older cached snapshots", async () => {
        const { service } = createService();

        await service.restore(
            async () => createCachedSnapshot()
        );

        const originalState = service.getState();

        expect(
            await service.restore(
                async () => createCachedSnapshot(
                    TEST_TIMESTAMP - 15000
                ),
                true
            )
        ).toBe(false);

        expect(service.getState())
            .toEqual(originalState);
    });

    it("rejects identical snapshots in newer mode", async () => {
        const { service } = createService();

        await service.restore(
            async () => createCachedSnapshot()
        );

        const listener = vi.fn();

        service.subscribe(listener);

        expect(
            await service.restore(
                async () => createCachedSnapshot(),
                true
            )
        ).toBe(false);

        expect(listener)
            .not.toHaveBeenCalled();
    });

    it("rejects snapshots with older resource data", async () => {
        const { service } = createService();

        await service.restore(
            async () => createCachedSnapshot(
                TEST_TIMESTAMP - 10000
            )
        );

        const incoming = createCachedSnapshot();

        incoming.snapshot.bars.fetchedAt =
            TEST_TIMESTAMP - 20000;

        const originalState = service.getState();

        expect(
            await service.restore(
                async () => incoming,
                true
            )
        ).toBe(false);

        expect(service.getState())
            .toEqual(originalState);
    });

    it("rejects snapshots with older chain data", async () => {
        const { service } = createService();

        await service.restore(
            async () => createCachedSnapshot(
                TEST_TIMESTAMP - 10000
            )
        );

        const incoming = createCachedSnapshot();

        incoming.snapshot.chain.fetchedAt =
            TEST_TIMESTAMP - 20000;

        const originalState = service.getState();

        expect(
            await service.restore(
                async () => incoming,
                true
            )
        ).toBe(false);

        expect(service.getState())
            .toEqual(originalState);
    });

    it("does not replace newer live data with cached data", async () => {
        const { service } = createService();

        await service.refresh();

        const originalState = service.getState();

        expect(
            await service.restore(
                async () => createCachedSnapshot(
                    TEST_TIMESTAMP - 15000
                ),
                true
            )
        ).toBe(false);

        expect(service.getState())
            .toEqual(originalState);

        expect(service.getState().origin)
            .toBe("live");
    });

    it("rejects newer restoration during live retrieval", async () => {
        const { service } = createService();

        const request = service.refresh();

        const loadSnapshot = vi.fn(
            async () => createCachedSnapshot()
        );

        expect(
            await service.restore(
                loadSnapshot,
                true
            )
        ).toBe(false);

        expect(loadSnapshot)
            .not.toHaveBeenCalled();

        await request;

        expect(service.getState().origin)
            .toBe("live");
    });

    it("rejects snapshots when application consent fails", async () => {
        const { service } = createService();

        const cached = createCachedSnapshot();

        const canApply = vi.fn(() => false);

        expect(
            await service.restore(
                async () => cached,
                true,
                canApply
            )
        ).toBe(false);

        expect(canApply)
            .toHaveBeenCalledWith(cached);

        expect(service.getState().status)
            .toBe("idle");

        expect(service.getState().bars)
            .toBeNull();
    });

    it("rechecks consent after asynchronous snapshot loading", async () => {
        const { service } = createService();

        let consent = true;

        expect(
            await service.restore(
                async () => {
                    consent = false;

                    return createCachedSnapshot();
                },
                true,
                () => consent
            )
        ).toBe(false);

        expect(service.getState().status)
            .toBe("idle");
    });

    it("rejects snapshots when consent validation throws", async () => {
        const { service } = createService();

        expect(
            await service.restore(
                async () => createCachedSnapshot(),
                true,
                () => {
                    throw new Error(
                        "Consent unavailable"
                    );
                }
            )
        ).toBe(false);

        expect(service.getState().status)
            .toBe("idle");
    });

    it("clears cached player information on demand", async () => {
        const { service } = createService();

        await service.restore(
            async () => createCachedSnapshot()
        );

        const listener = vi.fn();

        service.subscribe(listener);

        expect(service.clearCachedData())
            .toBe(true);

        expect(service.getState()).toEqual({
            status: "idle",
            bars: null,
            chain: null,
            error: null
        });

        expect(listener)
            .toHaveBeenCalledTimes(1);

        expect(listener)
            .toHaveBeenCalledWith(
                service.getState()
            );
    });

    it("does not clear live information when clearing cached data", async () => {
        const { service } = createService();

        await service.refresh();

        const originalState = service.getState();

        const listener = vi.fn();

        service.subscribe(listener);

        expect(service.clearCachedData())
            .toBe(false);

        expect(service.getState())
            .toEqual(originalState);

        expect(listener)
            .not.toHaveBeenCalled();
    });
});