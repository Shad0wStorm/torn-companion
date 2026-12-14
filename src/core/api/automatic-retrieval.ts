import {
    AutomaticRetrievalSettings
} from "./automatic-retrieval-settings";

import { apiKeyService } from
    "./credentials";

import { createCredentialFingerprint } from
    "./credential-fingerprint";

import {
    createConsentGrantId
} from "./consent-grant";

import {
    isAutomaticConsentRecord
} from "./consent-record";

export const AUTOMATIC_RETRIEVAL_STORAGE =
    "torn-companion:automatic-retrieval";

export const AUTOMATIC_CONSENT_STORAGE =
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

                const consent = GM_getValue<unknown>(
                    AUTOMATIC_CONSENT_STORAGE,
                    null
                );

                return (
                    !locallyBlocked &&
                    enabled === true &&
                    isAutomaticConsentRecord(consent)
                );
            },

            setEnabled(enabled): void {
                if (!enabled) {
                    locallyBlocked = true;
                    consentGeneration++;

                    GM_deleteValue(AUTOMATIC_CONSENT_STORAGE);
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

        const existingGrantId =
            getCurrentAutomaticConsentGrantId(
                fingerprint
            );

        if (existingGrantId !== null) {
            return true;
        }

        const grantId = createConsentGrantId();

        GM_setValue(
            AUTOMATIC_CONSENT_STORAGE,
            {
                credentialFingerprint: fingerprint,
                grantId
            }
        );

        if (!automaticRetrieval.setEnabled(true)) {
            automaticRetrieval.revoke();

            return false;
        }

        return true;
    } catch {
        if (generation === consentGeneration) {
            automaticRetrieval.revoke();
        }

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
            hasCurrentAutomaticRetrievalConsent(
                fingerprint
            )
        );
    } catch {
        return false;
    }
}

export function getCurrentAutomaticConsentGrantId(
    fingerprint: string
): string | null {
    try {
        if (!automaticRetrieval.isEnabled()) {
            return null;
        }

        const consent = GM_getValue<unknown>(
            AUTOMATIC_CONSENT_STORAGE,
            null
        );

        if (
            !isAutomaticConsentRecord(consent) ||

            consent.credentialFingerprint !==
            fingerprint
        ) {
            return null;
        }

        return consent.grantId;
    } catch {
        return null;
    }
}

export function hasCurrentAutomaticRetrievalConsent(
    fingerprint: string
): boolean {
    return (
        getCurrentAutomaticConsentGrantId(
            fingerprint
        ) !== null
    );
}

export async function synchroniseAutomaticRetrieval():
    Promise<void> {

    const generation = ++consentGeneration;

    locallyBlocked = true;

    try {
        const key = apiKeyService.getKey();

        const revision =
            apiKeyService.getRevision();

        if (!key) {
            return;
        }

        const fingerprint =
            await createCredentialFingerprint(key);

        if (
            generation !== consentGeneration ||
            key !== apiKeyService.getKey() ||
            revision !== apiKeyService.getRevision()
        ) {
            return;
        }

        const enabled = GM_getValue<unknown>(
            AUTOMATIC_RETRIEVAL_STORAGE,
            false
        );

        const consent = GM_getValue<unknown>(
            AUTOMATIC_CONSENT_STORAGE,
            null
        );

        locallyBlocked = !(
            enabled === true &&

            isAutomaticConsentRecord(consent) &&

            consent.credentialFingerprint ===
            fingerprint
        );
    } catch {
        // Fail closed if consent cannot be verified.
    } finally {
        if (generation === consentGeneration) {
            automaticRetrieval.notifyExternalChange();
        }
    }
}

apiKeyService.subscribe(() => {
    automaticRetrieval.revoke();
});