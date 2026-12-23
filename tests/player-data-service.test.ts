import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import { PlayerDataService } from
    "../src/core/player/player-data-service";

import { ApiError } from
    "../src/core/api/api-error";

import type {
    PlayerBarsSnapshot,
    PlayerChainSnapshot
} from "../src/types/torn-api";

function setup() {
    const bars: PlayerBarsSnapshot = {
        fetchedAt: 100_000,

        bars: {
            energy: {
                current: 85,
                maximum: 150
            },

            nerve: {
                current: 42,
                maximum: 60
            },

            happy: {
                current: 4200,
                maximum: 4500
            },

            life: {
                current: 3200,
                maximum: 3200
            }
        }
    };

    const chain: PlayerChainSnapshot = {
        fetchedAt: 100_000,

        chain: {
            id: 123,
            current: 87,
            maximum: 100
        }
    };

    const source = {
        getPlayerBars: vi.fn()
            .mockResolvedValue(bars),

        getPlayerChain: vi.fn()
            .mockResolvedValue(chain)
    };

    const service =
        new PlayerDataService(source);

    return {
        service,
        source,
        bars,
        chain
    };
}

describe("PlayerDataService", () => {
    it("starts with an idle state", () => {
        const { service } = setup();

        expect(service.getState()).toEqual({
            status: "idle",
            bars: null,
            chain: null,
            error: null
        });
    });

    it("does not retrieve data automatically", () => {
        const { source } = setup();

        expect(source.getPlayerBars)
            .not.toHaveBeenCalled();

        expect(source.getPlayerChain)
            .not.toHaveBeenCalled();
    });

    it("enters the loading state", async () => {
        const { service } = setup();

        const request = service.refresh();

        expect(service.getState().status)
            .toBe("loading");

        await request;
    });

    it("retrieves both player snapshots", async () => {
        const {
            service,
            bars,
            chain
        } = setup();

        await service.refresh();

        expect(service.getState()).toEqual({
            status: "ready",
            bars,
            chain,
            error: null,
            origin: "live",
            failure: undefined
        });
    });

    it("forces refresh by default", async () => {
        const { service, source } = setup();

        await service.refresh();

        expect(source.getPlayerBars)
            .toHaveBeenCalledWith({
                forceRefresh: true
            });

        expect(source.getPlayerChain)
            .toHaveBeenCalledWith({
                forceRefresh: true
            });
    });

    it("supports cached retrieval", async () => {
        const { service, source } = setup();

        await service.refresh({
            forceRefresh: false
        });

        expect(source.getPlayerBars)
            .toHaveBeenCalledWith({
                forceRefresh: false
            });

        expect(source.getPlayerChain)
            .toHaveBeenCalledWith({
                forceRefresh: false
            });
    });

    it("preserves retrieval timestamps", async () => {
        const { service } = setup();

        await service.refresh();

        const state = service.getState();

        expect(state.bars?.fetchedAt)
            .toBe(100_000);

        expect(state.chain?.fetchedAt)
            .toBe(100_000);
    });

    it("shares simultaneous refresh operations", async () => {
        const { service, source } = setup();

        const first = service.refresh();
        const second = service.refresh();

        expect(first).toBe(second);

        await Promise.all([first, second]);

        expect(source.getPlayerBars)
            .toHaveBeenCalledTimes(1);

        expect(source.getPlayerChain)
            .toHaveBeenCalledTimes(1);
    });

    it("allows subsequent refresh operations", async () => {
        const { service, source } = setup();

        await service.refresh();
        await service.refresh();

        expect(source.getPlayerBars)
            .toHaveBeenCalledTimes(2);

        expect(source.getPlayerChain)
            .toHaveBeenCalledTimes(2);
    });

    it("supports missing chain information", async () => {
        const { service, source } = setup();

        source.getPlayerChain
            .mockRejectedValueOnce(
                new ApiError("Chain unavailable.")
            );

        await service.refresh();

        expect(service.getState()).toMatchObject({
            status: "partial",
            bars: {
                bars: {
                    energy: {
                        current: 85
                    }
                }
            },
            chain: null,
            error: "Chain unavailable."
        });
    });

    it("supports missing resource information", async () => {
        const { service, source } = setup();

        source.getPlayerBars
            .mockRejectedValueOnce(
                new ApiError("Resources unavailable.")
            );

        await service.refresh();

        expect(service.getState()).toMatchObject({
            status: "partial",
            bars: null,
            chain: {
                chain: {
                    current: 87
                }
            },
            error: "Resources unavailable."
        });
    });

    it("handles complete retrieval failure", async () => {
        const { service, source } = setup();

        source.getPlayerBars
            .mockRejectedValueOnce(
                new ApiError("API unavailable.")
            );

        source.getPlayerChain
            .mockRejectedValueOnce(
                new ApiError("API unavailable.")
            );

        await service.refresh();

        expect(service.getState()).toEqual({
            status: "error",
            bars: null,
            chain: null,
            error: "API unavailable.",
            failure: {
                action: "stop",
                code: undefined
            }
        });
    });

    it("does not expose unexpected error details", async () => {
        const { service, source } = setup();

        source.getPlayerBars
            .mockRejectedValueOnce(
                new Error("Internal details")
            );

        await service.refresh();

        expect(service.getState().error)
            .toBe("Unable to retrieve player data.");
    });

    it("allows recovery after a failed refresh", async () => {
        const { service, source } = setup();

        source.getPlayerBars
            .mockRejectedValueOnce(
                new ApiError("API unavailable.")
            );

        source.getPlayerChain
            .mockRejectedValueOnce(
                new ApiError("API unavailable.")
            );

        await service.refresh();

        expect(service.getState().status)
            .toBe("error");

        await service.refresh();

        expect(service.getState().status)
            .toBe("ready");
    });

    it("notifies subscribers of state changes", async () => {
        const { service } = setup();

        const listener = vi.fn();

        service.subscribe(listener);

        await service.refresh();

        expect(listener).toHaveBeenCalledTimes(2);

        expect(listener)
            .toHaveBeenNthCalledWith(
                1,
                expect.objectContaining({
                    status: "loading"
                })
            );

        expect(listener)
            .toHaveBeenNthCalledWith(
                2,
                expect.objectContaining({
                    status: "ready"
                })
            );
    });

    it("supports unsubscribing", async () => {
        const { service } = setup();

        const listener = vi.fn();

        const unsubscribe =
            service.subscribe(listener);

        unsubscribe();

        await service.refresh();

        expect(listener).not.toHaveBeenCalled();
    });

    it("clears existing player data", async () => {
        const { service } = setup();

        await service.refresh();

        service.clear();

        expect(service.getState()).toEqual({
            status: "idle",
            bars: null,
            chain: null,
            error: null
        });
    });

    it("notifies subscribers when cleared", async () => {
        const { service } = setup();

        await service.refresh();

        const listener = vi.fn();

        service.subscribe(listener);

        service.clear();

        expect(listener).toHaveBeenCalledWith({
            status: "idle",
            bars: null,
            chain: null,
            error: null
        });
    });

    it("prevents cleared requests restoring old data", async () => {
        const {
            service,
            source,
            bars
        } = setup();

        let resolveBars!:
            (value: PlayerBarsSnapshot) => void;

        source.getPlayerBars
            .mockReturnValueOnce(
                new Promise<PlayerBarsSnapshot>(
                    resolve => {
                        resolveBars = resolve;
                    }
                )
            );

        const request = service.refresh();

        await vi.waitFor(() => {
            expect(source.getPlayerBars)
                .toHaveBeenCalledTimes(1);
        });

        service.clear();

        resolveBars(bars);

        await request;

        expect(service.getState().status)
            .toBe("idle");

        expect(service.getState().bars)
            .toBeNull();
    });

    it("allows new retrieval after clearing", async () => {
        const { service } = setup();

        await service.refresh();

        service.clear();

        await service.refresh();

        expect(service.getState().status)
            .toBe("ready");
    });

    it("protects state against external mutation", async () => {
        const { service } = setup();

        await service.refresh();

        const state = service.getState();

        state.status = "error";

        state.bars!.bars.energy.current = 0;

        expect(service.getState().status)
            .toBe("ready");

        expect(
            service.getState().bars?.bars.energy.current
        ).toBe(85);
    });

    it("protects state against subscriber mutation", async () => {
        const { service } = setup();

        service.subscribe(state => {
            state.status = "error";

            if (state.bars) {
                state.bars.bars.energy.current = 0;
            }
        });

        await service.refresh();

        expect(service.getState().status)
            .toBe("ready");

        expect(
            service.getState().bars?.bars.energy.current
        ).toBe(85);
    });
});

describe("PlayerDataService request authorisation", () => {
    it("does not start an unauthorised refresh", async () => {
        const { service, source } = setup();

        await service.refresh({
            forceRefresh: true,
            canRequest: () => false
        });

        expect(source.getPlayerBars)
            .not.toHaveBeenCalled();

        expect(source.getPlayerChain)
            .not.toHaveBeenCalled();

        expect(service.getState().status)
            .toBe("idle");
    });

    it("cancels refresh before deferred retrieval", async () => {
        const { service, source } = setup();

        let authorised = true;

        const pending = service.refresh({
            forceRefresh: true,
            canRequest: () => authorised
        });

        authorised = false;

        await pending;

        expect(source.getPlayerBars)
            .not.toHaveBeenCalled();

        expect(source.getPlayerChain)
            .not.toHaveBeenCalled();

        expect(service.getState().status)
            .toBe("idle");
    });

    it("discards results after authorisation is withdrawn", async () => {
        const { service, source, bars } = setup();

        let authorised = true;

        source.getPlayerBars
            .mockImplementationOnce(async () => {
                authorised = false;

                return bars;
            });

        await service.refresh({
            forceRefresh: true,
            canRequest: () => authorised
        });

        expect(service.getState().status)
            .toBe("idle");

        expect(service.getState().bars)
            .toBeNull();

        expect(service.getState().chain)
            .toBeNull();
    });

    it("allows manual retrieval after automatic cancellation", async () => {
        const { service, source } = setup();

        let authorised = true;

        const automatic = service.refresh({
            forceRefresh: true,
            canRequest: () => authorised
        });

        authorised = false;

        const manual = service.refresh();

        await Promise.all([
            automatic,
            manual
        ]);

        expect(service.getState().status)
            .toBe("ready");

        expect(source.getPlayerBars)
            .toHaveBeenCalledTimes(1);

        expect(source.getPlayerChain)
            .toHaveBeenCalledTimes(1);
    });

    it("fails closed when authorisation cannot be checked", async () => {
        const { service, source } = setup();

        await service.refresh({
            forceRefresh: true,
            canRequest: () => {
                throw new Error("Unavailable");
            }
        });

        expect(source.getPlayerBars)
            .not.toHaveBeenCalled();

        expect(service.getState().status)
            .toBe("idle");
    });
});

describe("PlayerDataService non-destructive refresh", () => {
    it("retains existing snapshots during refresh", async () => {
        const { service, bars, chain } = setup();

        await service.refresh();

        const pending = service.refresh();

        expect(service.getState()).toMatchObject({
            status: "loading",
            bars,
            chain,
            origin: "live"
        });

        await pending;
    });

    it("preserves timestamps during refresh", async () => {
        const { service } = setup();

        await service.refresh();

        const previous = service.getState();

        const pending = service.refresh();

        expect(service.getState().bars?.fetchedAt)
            .toBe(previous.bars?.fetchedAt);

        expect(service.getState().chain?.fetchedAt)
            .toBe(previous.chain?.fetchedAt);

        await pending;
    });

    it("replaces retained data after successful retrieval", async () => {
        const { service, source, bars } = setup();

        await service.refresh();

        const replacement = structuredClone(bars);

        replacement.fetchedAt += 30_000;
        replacement.bars.energy.current = 100;

        source.getPlayerBars
            .mockResolvedValueOnce(replacement);

        const pending = service.refresh();

        expect(
            service.getState().bars?.bars.energy.current
        ).toBe(85);

        await pending;

        expect(
            service.getState().bars?.bars.energy.current
        ).toBe(100);

        expect(service.getState().status)
            .toBe("ready");
    });

    it("clears retained data when credentials are invalidated", async () => {
        const { service } = setup();

        await service.refresh();

        const pending = service.refresh();

        service.clear();

        expect(service.getState().bars)
            .toBeNull();

        expect(service.getState().chain)
            .toBeNull();

        await pending;

        expect(service.getState().status)
            .toBe("idle");

        expect(service.getState().bars)
            .toBeNull();
    });

    it("clears retained data when automatic consent is withdrawn", async () => {
        const { service } = setup();

        await service.refresh();

        let authorised = true;

        const pending = service.refresh({
            forceRefresh: true,
            canRequest: () => authorised
        });

        expect(service.getState().bars)
            .not.toBeNull();

        authorised = false;

        await pending;

        expect(service.getState().status)
            .toBe("idle");

        expect(service.getState().bars)
            .toBeNull();

        expect(service.getState().chain)
            .toBeNull();
    });

    it("does not retain failed snapshots after a stop error", async () => {
        const { service, source } = setup();

        await service.refresh();

        source.getPlayerBars.mockRejectedValueOnce(
            new ApiError("API unavailable.")
        );

        source.getPlayerChain.mockRejectedValueOnce(
            new ApiError("API unavailable.")
        );

        await service.refresh();

        expect(service.getState()).toMatchObject({
            status: "error",
            bars: null,
            chain: null
        });
    });
});