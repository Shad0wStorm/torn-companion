import {
    AutomaticRetrievalSettings
} from "./automatic-retrieval-settings";

import { apiKeyService } from
    "./credentials";

export const AUTOMATIC_RETRIEVAL_STORAGE =
    "torn-companion:automatic-retrieval";

export const automaticRetrieval =
    new AutomaticRetrievalSettings(
        {
            getEnabled(): unknown {
                return GM_getValue(
                    AUTOMATIC_RETRIEVAL_STORAGE,
                    false
                );
            },

            setEnabled(enabled): void {
                GM_setValue(
                    AUTOMATIC_RETRIEVAL_STORAGE,
                    enabled
                );
            }
        },

        () => apiKeyService.hasKey()
    );

apiKeyService.subscribe(() => {
    automaticRetrieval.revoke();
});