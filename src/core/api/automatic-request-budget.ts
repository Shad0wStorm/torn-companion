import {
    AutomaticRequestGate
} from "./automatic-request-gate";

import type {
    AutomaticRequestStorage,
    RequestLock
} from "./automatic-request-gate";

const STORAGE_KEY =
    "torn-companion:automatic-player-request";

const LOCK_NAME =
    "torn-companion:automatic-player-request";

const storage: AutomaticRequestStorage = {
    getLastRequest(): unknown {
        return GM_getValue(
            STORAGE_KEY,
            null
        );
    },

    setLastRequest(timestamp): void {
        GM_setValue(
            STORAGE_KEY,
            timestamp
        );
    }
};

const lock: RequestLock = {
    async runExclusive(action): Promise<boolean> {
        if (!navigator.locks) {
            return false;
        }

        return navigator.locks.request(
            LOCK_NAME,
            {
                mode: "exclusive",
                ifAvailable: true
            },
            acquiredLock => {
                if (!acquiredLock) {
                    return false;
                }

                return action();
            }
        );
    }
};

export const automaticRequestBudget =
    new AutomaticRequestGate(
        storage,
        lock
    );