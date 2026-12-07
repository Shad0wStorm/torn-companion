import {
    AutomaticRetrievalSettings
} from "./automatic-retrieval-settings";

import { apiKeyService } from "./credentials";

export const AUTOMATIC_RETRIEVAL_STORAGE =
    "torn-companion:automatic-retrieval";

interface RetrievalConsent {
    enabled: true;
    credential: string;
}

export const automaticRetrieval =
    new AutomaticRetrievalSettings(
        {
            getEnabled(): unknown {
                const consent: unknown = GM_getValue(
                    AUTOMATIC_RETRIEVAL_STORAGE,
                    false
                );

                if (
                    typeof consent !== "object" ||
                    consent === null
                ) {
                    return false;
                }

                const record =
                    consent as Partial<RetrievalConsent>;

                const key = apiKeyService.getKey();

                return (
                    key !== null &&
                    record.enabled === true &&
                    record.credential === key
                );
            },

            setEnabled(enabled): void {
                if (!enabled) {
                    GM_setValue(
                        AUTOMATIC_RETRIEVAL_STORAGE,
                        false
                    );

                    return;
                }

                const key = apiKeyService.getKey();

                if (!key) {
                    throw new Error(
                        "Credentials unavailable."
                    );
                }

                const consent: RetrievalConsent = {
                    enabled: true,
                    credential: key
                };

                GM_setValue(
                    AUTOMATIC_RETRIEVAL_STORAGE,
                    consent
                );
            }
        },

        () => apiKeyService.hasKey()
    );

apiKeyService.subscribe(() => {
    automaticRetrieval.revoke();
});