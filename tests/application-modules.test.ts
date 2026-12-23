// @vitest-environment jsdom

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import { Application } from "../src/core/application";

import {
    hasPlayerDataModules
} from "../src/core/module-requirements";

import {
    playerRefreshScheduler
} from "../src/core/player/player-refresh";

import {
    automaticRetrieval,
    synchroniseAutomaticRetrieval
} from "../src/core/api/automatic-retrieval";

import {
    credentialMonitor
} from "../src/core/api/credentials";

import {
    playerData
} from "../src/core/player/player-data";

import {
    playerCache
} from "../src/core/player/cache/player-cache";

import { clock } from "../src/core/time/clock";
import { logger } from "../src/core/logger";

vi.mock("../src/core/module-requirements", () => ({
    hasPlayerDataModules: vi.fn()
}));

vi.mock("../src/ui/components/companion-panel", () => ({
    createCompanionPanel: vi.fn(),
    removeCompanionPanel: vi.fn()
}));

vi.mock("../src/core/navigation", () => ({
    getPageContext: vi.fn()
}));

vi.mock("../src/core/logger", () => ({
    logger: {
        info: vi.fn(),
        debug: vi.fn(),
        warn: vi.fn()
    }
}));

vi.mock("../src/core/api/credentials", () => ({
    credentialMonitor: {
        start: vi.fn(),
        stop: vi.fn()
    },

    apiKeyService: {
        getKey: vi.fn(() => "1234567890abcdef"),
        getRevision: vi.fn(() => 0)
    }
}));

vi.mock("../src/core/player/player-refresh", () => ({
    playerRefreshScheduler: {
        start: vi.fn(),
        stop: vi.fn(),
        wake: vi.fn(),
        resetSuspension: vi.fn()
    }
}));

vi.mock("../src/core/api/automatic-retrieval", () => ({
    automaticRetrieval: {
        subscribe: vi.fn()
    },

    AUTOMATIC_RETRIEVAL_STORAGE: "automatic-retrieval",
    AUTOMATIC_CONSENT_STORAGE: "automatic-consent",

    synchroniseAutomaticRetrieval:
        vi.fn().mockResolvedValue(undefined)
}));

vi.mock("../src/core/player/player-data", () => ({
    playerData: {
        restore: vi.fn().mockResolvedValue(true),
        clear: vi.fn(),
        clearCachedData: vi.fn(),
        expireCachedData: vi.fn(),

        getState: vi.fn(() => ({
            status: "idle",
            bars: null,
            chain: null,
            error: null
        }))
    }
}));

vi.mock("../src/core/player/cache/player-cache", () => ({
    playerCache: {
        load: vi.fn().mockResolvedValue(null)
    }
}));

vi.mock(
    "../src/core/player/cache/player-cache-consent",
    () => ({
        PLAYER_CACHE_CONSENT_STORAGE: "player-cache-consent",

        subscribePlayerCacheConsent:
            vi.fn(() => () => {}),

        getCurrentPlayerCacheConsentGrantId:
            vi.fn(() => null),

        synchronisePlayerCacheConsent:
            vi.fn().mockResolvedValue(undefined)
    })
);

vi.mock("../src/core/time/clock", () => ({
    clock: {
        subscribe: vi.fn(() => () => {})
    }
}));

let app: Application | undefined;

let automaticListener:
    | Parameters<typeof automaticRetrieval.subscribe>[0]
    | undefined;

beforeEach(() => {
    vi.clearAllMocks();

    automaticListener = undefined;

    vi.mocked(hasPlayerDataModules)
        .mockReturnValue(true);

    vi.mocked(automaticRetrieval.subscribe)
        .mockImplementation(listener => {
            automaticListener = listener;

            return () => {
                automaticListener = undefined;
            };
        });

    let listenerId = 0;

    vi.stubGlobal(
        "GM_addValueChangeListener",
        vi.fn(() => ++listenerId)
    );

    vi.stubGlobal(
        "GM_removeValueChangeListener",
        vi.fn()
    );
});

afterEach(() => {
    app?.destroy();
    app = undefined;

    vi.unstubAllGlobals();
});

function startApplication(): Application {
    app = new Application();

    app.initialise();

    return app;
}

describe("Application Module Lifecycle", () => {

    it("starts player services when required", async () => {
        startApplication();

        await vi.waitFor(() => {
            expect(playerRefreshScheduler.start)
                .toHaveBeenCalledTimes(1);
        });

        expect(playerData.restore)
            .toHaveBeenCalledTimes(1);

        expect(clock.subscribe)
            .toHaveBeenCalledTimes(1);
    });

    it("does not start player services for manual modules", async () => {
        vi.mocked(hasPlayerDataModules)
            .mockReturnValue(false);

        const application = startApplication();

        await vi.waitFor(() => {
            expect(playerCache.load)
                .toHaveBeenCalledTimes(1);
        });

        expect(playerRefreshScheduler.start)
            .not.toHaveBeenCalled();

        expect(playerData.restore)
            .not.toHaveBeenCalled();

        expect(clock.subscribe)
            .not.toHaveBeenCalled();

        expect(credentialMonitor.start)
            .toHaveBeenCalledTimes(1);

        application.destroy();

        expect(playerRefreshScheduler.stop)
            .not.toHaveBeenCalled();

        expect(credentialMonitor.stop)
            .toHaveBeenCalledTimes(1);
    });

    it("does not wake the scheduler for inactive player modules", async () => {
        vi.mocked(hasPlayerDataModules)
            .mockReturnValue(false);

        startApplication();

        await vi.waitFor(() => {
            expect(playerCache.load)
                .toHaveBeenCalledTimes(1);
        });

        expect(automaticListener).toBeDefined();

        automaticListener!(true, "local");

        document.dispatchEvent(
            new Event("visibilitychange")
        );

        expect(playerRefreshScheduler.wake)
            .not.toHaveBeenCalled();

        expect(playerRefreshScheduler.resetSuspension)
            .not.toHaveBeenCalled();
    });

    it("wakes the scheduler for active player modules", async () => {
        startApplication();

        await vi.waitFor(() => {
            expect(playerRefreshScheduler.start)
                .toHaveBeenCalledTimes(1);
        });

        expect(automaticListener).toBeDefined();

        automaticListener!(true, "local");

        document.dispatchEvent(
            new Event("visibilitychange")
        );

        expect(playerRefreshScheduler.resetSuspension)
            .toHaveBeenCalledTimes(1);

        expect(playerRefreshScheduler.wake)
            .toHaveBeenCalledTimes(2);
    });

    it("does not start inactive services after a cache maintenance failure",
        async () => {
            vi.mocked(hasPlayerDataModules)
                .mockReturnValue(false);

            vi.mocked(playerCache.load)
                .mockRejectedValueOnce(
                    new Error("Cache unavailable")
                );

            startApplication();

            await vi.waitFor(() => {
                expect(logger.warn)
                    .toHaveBeenCalledWith(
                        "Unable to restore cached player data."
                    );
            });

            expect(playerRefreshScheduler.start)
                .not.toHaveBeenCalled();
        }
    );

    it("does not start services after destruction during startup",
        async () => {
            let completeStartup!: () => void;

            vi.mocked(synchroniseAutomaticRetrieval)
                .mockImplementationOnce(() =>
                    new Promise<void>(resolve => {
                        completeStartup = resolve;
                    })
                );

            const application = startApplication();

            application.destroy();

            completeStartup();

            await Promise.resolve();

            expect(playerData.restore)
                .not.toHaveBeenCalled();

            expect(playerRefreshScheduler.start)
                .not.toHaveBeenCalled();

            expect(playerRefreshScheduler.stop)
                .toHaveBeenCalledTimes(1);
        }
    );
});