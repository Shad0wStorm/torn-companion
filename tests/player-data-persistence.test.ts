import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import {
    PlayerDataService
} from "../src/core/player/player-data-service";

import {
    createPlayerSnapshot,
    TEST_FINGERPRINT,
    TEST_CONSENT_GRANT_ID
} from "./fixtures/player-snapshot";

function createService() {
    const snapshot = createPlayerSnapshot();

    const context = {
        consentGrantId: TEST_CONSENT_GRANT_ID,
        fingerprint: TEST_FINGERPRINT,
        revision: 0,
        generation: 0
    };

    const source = {
        getPlayerBars: vi.fn(
            async () => snapshot.bars
        ),

        getPlayerChain: vi.fn(
            async () => snapshot.chain
        )
    };

    const persistence = {
        captureContext: vi.fn(
            async (): Promise<typeof context | null> =>
                context
        ),

        save: vi.fn(async () => true)
    };

    const service = new PlayerDataService(
        source,
        persistence
    );

    return {
        service,
        source,
        persistence,
        context,
        snapshot
    };
}

describe("Player data persistence", () => {
    it("saves complete live snapshots", async () => {
        const {
            service,
            persistence,
            context,
            snapshot
        } = createService();

        await service.refresh();

        expect(persistence.save)
            .toHaveBeenCalledWith(
                context,
                snapshot.bars,
                snapshot.chain
            );
    });

    it("captures credentials before retrieving data", async () => {
        const {
            service,
            source,
            persistence
        } = createService();

        await service.refresh();

        expect(
            persistence.captureContext.mock
                .invocationCallOrder[0]
        ).toBeLessThan(
            source.getPlayerBars.mock
                .invocationCallOrder[0]
        );
    });

    it("does not save without a credential context", async () => {
        const {
            service,
            persistence
        } = createService();

        persistence.captureContext
            .mockResolvedValue(null);

        await service.refresh();

        expect(persistence.save)
            .not.toHaveBeenCalled();

        expect(service.getState().status)
            .toBe("ready");
    });

    it("does not save partial snapshots", async () => {
        const {
            service,
            source,
            persistence
        } = createService();

        source.getPlayerChain.mockRejectedValue(
            new Error("Chain unavailable")
        );

        await service.refresh();

        expect(persistence.save)
            .not.toHaveBeenCalled();

        expect(service.getState().status)
            .toBe("partial");
    });

    it("does not save failed API responses", async () => {
        const {
            service,
            source,
            persistence
        } = createService();

        source.getPlayerBars.mockRejectedValue(
            new Error("Bars unavailable")
        );

        source.getPlayerChain.mockRejectedValue(
            new Error("Chain unavailable")
        );

        await service.refresh();

        expect(persistence.save)
            .not.toHaveBeenCalled();

        expect(service.getState().status)
            .toBe("error");
    });

    it("preserves live data when saving fails", async () => {
        const {
            service,
            persistence
        } = createService();

        persistence.save.mockResolvedValue(false);

        await service.refresh();

        expect(service.getState().status)
            .toBe("ready");

        expect(service.getState().origin)
            .toBe("live");
    });

    it("preserves live data when saving throws", async () => {
        const {
            service,
            persistence
        } = createService();

        persistence.save.mockRejectedValue(
            new Error("Storage unavailable")
        );

        await service.refresh();

        expect(service.getState().status)
            .toBe("ready");
    });

    it("continues retrieval when context capture fails", async () => {
        const {
            service,
            persistence
        } = createService();

        persistence.captureContext.mockRejectedValue(
            new Error("Credentials unavailable")
        );

        await service.refresh();

        expect(service.getState().status)
            .toBe("ready");

        expect(persistence.save)
            .not.toHaveBeenCalled();
    });

    it("does not save after player data is cleared", async () => {
        const {
            service,
            source,
            persistence,
            snapshot
        } = createService();

        source.getPlayerBars.mockImplementation(
            async () => {
                service.clear();

                return snapshot.bars;
            }
        );

        await service.refresh();

        expect(persistence.save)
            .not.toHaveBeenCalled();

        expect(service.getState().status)
            .toBe("idle");
    });

    it("does not retrieve data after context capture is invalidated", async () => {
        const {
            service,
            source,
            persistence,
            context
        } = createService();

        persistence.captureContext.mockImplementation(
            async () => {
                service.clear();

                return context;
            }
        );

        await service.refresh();

        expect(source.getPlayerBars)
            .not.toHaveBeenCalled();

        expect(source.getPlayerChain)
            .not.toHaveBeenCalled();

        expect(persistence.save)
            .not.toHaveBeenCalled();
    });

    it("supports retrieval without persistence", async () => {
        const { source } = createService();

        const service =
            new PlayerDataService(source);

        await service.refresh();

        expect(service.getState().status)
            .toBe("ready");
    });
});