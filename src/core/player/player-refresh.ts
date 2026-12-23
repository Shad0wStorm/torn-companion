import {
    PlayerRefreshScheduler
} from "./player-refresh-scheduler";

import { playerData } from "./player-data";

import {
    automaticRetrieval
} from "../api/automatic-retrieval";

import {
    automaticRequestBudget
} from "../api/automatic-request-budget";

import {
    apiKeyService
} from "../api/credentials";

import {
    captureAutomaticConsentContext,
    isAutomaticConsentContextCurrent,
    type AutomaticConsentContext
} from "../api/automatic-consent-context";

let requestContext: AutomaticConsentContext | null =
    null;

function isRequestCurrent(): boolean {
    return (
        requestContext !== null &&
        isAutomaticConsentContextCurrent(
            requestContext
        )
    );
}

export const playerRefreshScheduler =
    new PlayerRefreshScheduler({
        isEnabled: () =>
            automaticRetrieval.isEnabled(),

        isVisible: () =>
            document.visibilityState === "visible",

        acquireBudget: async () => {
            requestContext = null;

            const context =
                await captureAutomaticConsentContext();

            if (context === null) {
                return false;
            }

            const acquired =
                await automaticRequestBudget.tryAcquire();

            if (
                !acquired ||
                !isAutomaticConsentContextCurrent(context)
            ) {
                return false;
            }

            requestContext = context;

            return true;
        },

        isRequestCurrent,

        refresh: async () => {
            const context = requestContext;

            if (
                context === null ||
                !isAutomaticConsentContextCurrent(context) 
            ) {
                return;
            }

            await playerData.refresh({
                forceRefresh: true,

                canRequest: () => isAutomaticConsentContextCurrent(context)
            });
        },

        getState: () =>
            playerData.getState(),

        suspend: () => {
            if (!isRequestCurrent()) {
                return;
            }

            const failure =
                playerData.getState().failure;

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