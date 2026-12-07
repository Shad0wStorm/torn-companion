import { PlayerRefreshScheduler } from
    "./player-refresh-scheduler";

import { playerData } from
    "./player-data";

import {
    automaticRetrieval,
    hasAutomaticRetrievalConsent
} from "../api/automatic-retrieval";

import { automaticRequestBudget } from
    "../api/automatic-request-budget";

import { apiKeyService } from
    "../api/credentials";

let requestKey: string | null = null;

let requestRevision: number | null = null;

export const playerRefreshScheduler =
    new PlayerRefreshScheduler({
        isEnabled: () =>
            automaticRetrieval.isEnabled(),

        isVisible: () =>
            document.visibilityState === "visible",

        acquireBudget: async () => {
            requestKey = null;
            requestRevision = null;

            const key = apiKeyService.getKey();

            const revision =
                apiKeyService.getRevision();

            if (
                !key ||
                !await hasAutomaticRetrievalConsent()
            ) {
                return false;
            }

            const acquired =
                await automaticRequestBudget.tryAcquire();

            if (
                !acquired ||
                !await hasAutomaticRetrievalConsent() ||
                key !== apiKeyService.getKey() ||
                revision !== apiKeyService.getRevision()
            ) {
                return false;
            }

            requestKey = key;
            requestRevision = revision;

            return true;
        },

        refresh: async () => {
            if (
                requestKey !== apiKeyService.getKey() ||
                requestRevision !== apiKeyService.getRevision()
            ) {
                return;
            }

            await playerData.refresh({
                forceRefresh: true
            });
        },

        getState: () =>
            playerData.getState(),

        suspend: () => {
            const failure =
                playerData.getState().failure;

            if (
                requestKey !== apiKeyService.getKey() ||
                requestRevision !== apiKeyService.getRevision()
            ) {
                return;
            }

            automaticRetrieval.revoke();

            if (
                failure?.code === 2 ||
                failure?.code === 13 ||
                failure?.code === 18
            ) {
                apiKeyService.removeKey();
            }
        }
    });