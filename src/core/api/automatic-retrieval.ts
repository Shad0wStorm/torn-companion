import {
    AutomaticRetrievalSettings
} from "./automatic-retrieval-settings";

import { apiKeyService } from
    "./credentials";

import { createCredentialFingerprint } from
    "./credential-fingerprint";

export const AUTOMATIC_RETRIEVAL_STORAGE =
    "torn-companion:automatic-retrieval";

const CONSENT_STORAGE =
    "torn-companion:automatic-retrieval-consent";

let consentGeneration = 0;

let locallyBlocked = false;

export const automaticRetrieval =
    new AutomaticRetrievalSettings(
        {
            getEnabled(): unknown {
                const enabled = GM_getValue<unknown>(
                    AUTOMATIC_RETRIEVAL_STORAGE,
                    false
                );

                return (
                    !locallyBlocked &&
                    enabled === true
                );
            },

            setEnabled(enabled): void {
                if (!enabled) {
                    locallyBlocked = true;
                    consentGeneration++;

                    GM_deleteValue(CONSENT_STORAGE);
                }

                GM_setValue(
                    AUTOMATIC_RETRIEVAL_STORAGE,
                    enabled
                );

                locallyBlocked = !enabled;
            }
        },

        () => apiKeyService.hasKey()
    );

export async function enableAutomaticRetrieval():
    Promise<boolean> {
    const generation = ++consentGeneration;

    try {
        const key = apiKeyService.getKey();

        const revision =
            apiKeyService.getRevision();

        if (!key) {
            return false;
        }

        const fingerprint =
            await createCredentialFingerprint(key);

        if (
            generation !== consentGeneration ||
            key !== apiKeyService.getKey() ||
            revision !== apiKeyService.getRevision()
        ) {
            return false;
        }

        GM_setValue(
            CONSENT_STORAGE,
            fingerprint
        );

        if (!automaticRetrieval.setEnabled(true)) {
            automaticRetrieval.revoke();

            return false;
        }

        return true;
    } catch {
        automaticRetrieval.revoke();

        return false;
    }
}

export async function hasAutomaticRetrievalConsent():
    Promise<boolean> {
    try {
        if (!automaticRetrieval.isEnabled()) {
            return false;
        }

        const generation = consentGeneration;

        const key = apiKeyService.getKey();

        const revision =
            apiKeyService.getRevision();

        if (!key) {
            return false;
        }

        const fingerprint =
            await createCredentialFingerprint(key);

        return (
            generation === consentGeneration &&
            key === apiKeyService.getKey() &&
            revision === apiKeyService.getRevision() &&
            automaticRetrieval.isEnabled() &&
            GM_getValue(
                CONSENT_STORAGE,
                null
            ) === fingerprint
        );
    } catch {
        return false;
    }
}

export function hasCurrentAutomaticRetrievalConsent(
    fingerprint: string
): boolean {
    try {
        return (
            automaticRetrieval.isEnabled() &&

            /^[a-f0-9]{64}$/.test(fingerprint) &&

            GM_getValue<unknown>(
                CONSENT_STORAGE,
                null
            ) === fingerprint
        );
    } catch {
        return false;
    }
}

apiKeyService.subscribe(() => {
    automaticRetrieval.revoke();
});