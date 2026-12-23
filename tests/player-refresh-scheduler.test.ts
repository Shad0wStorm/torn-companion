import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest";

import {
    PlayerRefreshScheduler
} from "../src/core/player/player-refresh-scheduler";

import type {
    PlayerDataState
} from "../src/types/player-state";

const schedulers: PlayerRefreshScheduler[] = [];

function setup() {
    const state: PlayerDataState = {
        status: "ready",
        bars: null,
        chain: null,
        error: null
    };

    const dependencies = {
        isEnabled: vi.fn(() => true),

        isVisible: vi.fn(() => true),

        isRequestCurrent: vi.fn(() => true),

        acquireBudget:
            vi.fn().mockResolvedValue(true),

        refresh:
            vi.fn().mockResolvedValue(undefined),

        getState:
            vi.fn(() => state),

        suspend: vi.fn()
    };

    const scheduler =
        new PlayerRefreshScheduler(dependencies);

    schedulers.push(scheduler);

    return {
        scheduler,
        dependencies,
        state
    };
}

async function flush(): Promise<void> {
    await vi.advanceTimersByTimeAsync(0);
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    for (const scheduler of schedulers) {
        scheduler.stop();
    }

    schedulers.length = 0;

    vi.clearAllTimers();

    vi.useRealTimers();
});

describe("PlayerRefreshScheduler", () => {
    it("refreshes immediately on startup", async () => {
        const { scheduler, dependencies } = setup();

        scheduler.start();

        await flush();

        expect(dependencies.refresh)
            .toHaveBeenCalledTimes(1);
    });

    it("refreshes every 30 seconds", async () => {
        const { scheduler, dependencies } = setup();

        scheduler.start();

        await flush();

        await vi.advanceTimersByTimeAsync(30_000);

        expect(dependencies.refresh)
            .toHaveBeenCalledTimes(2);
    });

    it("does not refresh before the interval", async () => {
        const { scheduler, dependencies } = setup();

        scheduler.start();

        await flush();

        await vi.advanceTimersByTimeAsync(29_999);

        expect(dependencies.refresh)
            .toHaveBeenCalledTimes(1);
    });

    it("does not refresh without consent", async () => {
        const { scheduler, dependencies } = setup();

        dependencies.isEnabled.mockReturnValue(false);

        scheduler.start();

        await flush();

        expect(dependencies.refresh)
            .not.toHaveBeenCalled();
    });

    it("does not refresh hidden tabs", async () => {
        const { scheduler, dependencies } = setup();

        dependencies.isVisible.mockReturnValue(false);

        scheduler.start();

        await flush();

        expect(dependencies.refresh)
            .not.toHaveBeenCalled();
    });

    it("resumes when the page becomes visible", async () => {
        const { scheduler, dependencies } = setup();

        dependencies.isVisible.mockReturnValue(false);

        scheduler.start();

        await flush();

        dependencies.isVisible.mockReturnValue(true);

        scheduler.wake();

        await flush();

        expect(dependencies.refresh)
            .toHaveBeenCalledTimes(1);
    });

    it("requires an available request budget", async () => {
        const { scheduler, dependencies } = setup();

        dependencies.acquireBudget
            .mockResolvedValue(false);

        scheduler.start();

        await flush();

        expect(dependencies.refresh)
            .not.toHaveBeenCalled();
    });

    it("does not refresh while data is loading", async () => {
        const {
            scheduler,
            dependencies,
            state
        } = setup();

        state.status = "loading";

        scheduler.start();

        await flush();

        expect(dependencies.refresh)
            .not.toHaveBeenCalled();
    });

    it("does not start duplicate schedulers", async () => {
        const { scheduler, dependencies } = setup();

        scheduler.start();

        scheduler.start();

        await flush();

        expect(dependencies.refresh)
            .toHaveBeenCalledTimes(1);
    });

    it("stops scheduled refreshes", async () => {
        const { scheduler, dependencies } = setup();

        scheduler.start();

        await flush();

        scheduler.stop();

        await vi.advanceTimersByTimeAsync(120_000);

        expect(dependencies.refresh)
            .toHaveBeenCalledTimes(1);
    });

    it("honours consent being withdrawn", async () => {
        const { scheduler, dependencies } = setup();

        scheduler.start();

        await flush();

        dependencies.isEnabled.mockReturnValue(false);

        await vi.advanceTimersByTimeAsync(30_000);

        expect(dependencies.refresh)
            .toHaveBeenCalledTimes(1);
    });

    it("rechecks consent after acquiring the budget", async () => {
        const { scheduler, dependencies } = setup();

        dependencies.acquireBudget
            .mockImplementation(async () => {
                dependencies.isEnabled
                    .mockReturnValue(false);

                return true;
            });

        scheduler.start();

        await flush();

        expect(dependencies.refresh)
            .not.toHaveBeenCalled();
    });

    it("rechecks visibility after acquiring the budget", async () => {
        const { scheduler, dependencies } = setup();

        dependencies.acquireBudget
            .mockImplementation(async () => {
                dependencies.isVisible
                    .mockReturnValue(false);

                return true;
            });

        scheduler.start();

        await flush();

        expect(dependencies.refresh)
            .not.toHaveBeenCalled();
    });

    it("backs off after rate limit errors", async () => {
        const {
            scheduler,
            dependencies,
            state
        } = setup();

        state.status = "error";

        state.failure = {
            action: "backoff",
            code: 5
        };

        scheduler.start();

        await flush();

        await vi.advanceTimersByTimeAsync(30_000);

        expect(dependencies.refresh)
            .toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(30_000);

        expect(dependencies.refresh)
            .toHaveBeenCalledTimes(2);
    });

    it("suspends after invalid credentials", async () => {
        const {
            scheduler,
            dependencies,
            state
        } = setup();

        state.status = "error";

        state.failure = {
            action: "stop",
            code: 2
        };

        scheduler.start();

        await flush();

        expect(dependencies.suspend)
            .toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(120_000);

        expect(dependencies.refresh)
            .toHaveBeenCalledTimes(1);
    });

    it("suspends after an unexpected failure", async () => {
        const { scheduler, dependencies } = setup();

        dependencies.refresh
            .mockRejectedValue(new Error("Failure"));

        scheduler.start();

        await flush();

        expect(dependencies.suspend)
            .toHaveBeenCalledTimes(1);
    });

    it("does not bypass the interval when woken", async () => {
        const { scheduler, dependencies } = setup();

        scheduler.start();

        await flush();

        scheduler.wake();

        await flush();

        expect(dependencies.refresh)
            .toHaveBeenCalledTimes(1);
    });

    it("can recover after explicit suspension reset", async () => {
        const {
            scheduler,
            dependencies,
            state
        } = setup();

        state.status = "error";

        state.failure = {
            action: "stop",
            code: 16
        };

        scheduler.start();

        await flush();

        state.status = "ready";

        state.failure = undefined;

        scheduler.resetSuspension();

        scheduler.wake();

        await flush();

        expect(dependencies.refresh)
            .toHaveBeenCalledTimes(2);
    });

    it("skips automatic retrieval when player data is fresh", async () => {
        const {
            scheduler,
            dependencies,
            state
        } = setup();

        state.bars = {
            fetchedAt: Date.now(),
            bars: {
                energy: { current: 85, maximum: 150 },
                nerve: { current: 42, maximum: 60 },
                happy: { current: 4200, maximum: 4500 },
                life: { current: 3200, maximum: 3200 }
            }
        };

        state.chain = {
            fetchedAt: Date.now(),
            chain: {
                id: 123,
                current: 87,
                maximum: 100
            }
        };

        scheduler.start();

        await flush();

        expect(dependencies.refresh)
            .not.toHaveBeenCalled();
    });

    it("refreshes when existing information becomes stale", async () => {
        const {
            scheduler,
            dependencies,
            state
        } = setup();

        state.bars = {
            fetchedAt: Date.now(),
            bars: {
                energy: { current: 85, maximum: 150 },
                nerve: { current: 42, maximum: 60 },
                happy: { current: 4200, maximum: 4500 },
                life: { current: 3200, maximum: 3200 }
            }
        };

        state.chain = {
            fetchedAt: Date.now(),
            chain: {
                id: 123,
                current: 87,
                maximum: 100
            }
        };

        scheduler.start();

        await flush();

        await vi.advanceTimersByTimeAsync(30_000);

        expect(dependencies.refresh)
            .toHaveBeenCalledTimes(1);
    });

    it("does not suspend when the request budget is unavailable", async () => {
        const {
            scheduler,
            dependencies
        } = setup();

        dependencies.acquireBudget
            .mockResolvedValue(false);

        scheduler.start();

        await flush();

        expect(dependencies.refresh)
            .not.toHaveBeenCalled();

        expect(dependencies.suspend)
            .not.toHaveBeenCalled();
    });
});

describe("PlayerRefreshScheduler consent protection", () => {
    it("does not refresh under an obsolete consent grant", async () => {
        const {
            scheduler,
            dependencies
        } = setup();

        dependencies.acquireBudget.mockImplementation(
            async () => {
                dependencies.isRequestCurrent
                    .mockReturnValue(false);

                return true;
            }
        );

        scheduler.start();

        await flush();

        expect(dependencies.refresh)
            .not.toHaveBeenCalled();

        expect(dependencies.suspend)
            .not.toHaveBeenCalled();
    });

    it("does not suspend replacement consent after an obsolete request fails", async () => {
        const {
            scheduler,
            dependencies,
            state
        } = setup();

        dependencies.refresh.mockImplementation(
            async () => {
                dependencies.isRequestCurrent
                    .mockReturnValue(false);

                state.status = "error";

                state.failure = {
                    action: "stop",
                    code: 2
                };
            }
        );

        scheduler.start();

        await flush();

        expect(dependencies.suspend)
            .not.toHaveBeenCalled();
    });

    it("ignores unexpected errors from obsolete requests", async () => {
        const {
            scheduler,
            dependencies
        } = setup();

        dependencies.refresh.mockImplementation(
            async () => {
                dependencies.isRequestCurrent
                    .mockReturnValue(false);

                throw new Error("Obsolete request");
            }
        );

        scheduler.start();

        await flush();

        expect(dependencies.suspend)
            .not.toHaveBeenCalled();
    });

    it("ignores request failures after suspension is reset", async () => {
        const {
            scheduler,
            dependencies
        } = setup();

        dependencies.refresh.mockImplementation(
            async () => {
                scheduler.resetSuspension();

                throw new Error("Obsolete request");
            }
        );

        scheduler.start();

        await flush();

        expect(dependencies.suspend)
            .not.toHaveBeenCalled();
    });

    it("does not suspend after being stopped during a request", async () => {
        const {
            scheduler,
            dependencies
        } = setup();

        dependencies.refresh.mockImplementation(
            async () => {
                scheduler.stop();

                throw new Error("Stopped request");
            }
        );

        scheduler.start();

        await flush();

        expect(dependencies.suspend)
            .not.toHaveBeenCalled();
    });
});
