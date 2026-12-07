import { PlayerRefreshScheduler } from
    "./player-refresh-scheduler";

import { playerData } from
    "./player-data";

import { automaticRetrieval } from
    "../api/automatic-retrieval";

import { automaticRequestBudget } from
    "../api/automatic-request-budget";

import { apiKeyService } from
    "../api/credentials";

export const playerRefreshScheduler =
    new PlayerRefreshScheduler({
        isEnabled: () =>
            automaticRetrieval.isEnabled(),

        isVisible: () =>
            document.visibilityState === "visible",

        acquireBudget: () =>
            automaticRequestBudget.tryAcquire(),

        refresh: () =>
            playerData.refresh({
                forceRefresh: true
            }),

        getState: () =>
            playerData.getState(),

        suspend: () => {
            const failure =
                playerData.getState().failure;

            automaticRetrieval.revoke();

            if (
                failure?.code === 2 ||
                failure?.code === 13
            ) {
                apiKeyService.removeKey();
            }
        }
    });