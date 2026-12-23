import { apiKeyService } from "./credentials";

import {
    automaticRetrieval,
    AUTOMATIC_CONSENT_STORAGE,
    getCurrentAutomaticConsentGrantId
} from "./automatic-retrieval";

import {
    isAutomaticConsentRecord
} from "./consent-record";

import {
    createCredentialFingerprint
} from "./credential-fingerprint";

export interface AutomaticConsentContext {
    readonly credentialFingerprint: string;
    readonly grantId: string;
    readonly credentialRevision: number;
}

const contextCredentials = new WeakMap<AutomaticConsentContext, string>();

export function isAutomaticConsentContextCurrent(
    context: AutomaticConsentContext
): boolean {
    try {
        const originalKey =
            contextCredentials.get(context);

        return (
            originalKey !== undefined &&
            originalKey === apiKeyService.getKey() &&
            apiKeyService.getRevision() ===
                context.credentialRevision &&
            getCurrentAutomaticConsentGrantId(
                context.credentialFingerprint
            ) === context.grantId
        );
    } catch {
        return false;
    }
}

export async function captureAutomaticConsentContext():
    Promise<AutomaticConsentContext | null> {
    try {
        const key = apiKeyService.getKey();
        const revision = apiKeyService.getRevision();

        if (!key || !automaticRetrieval.isEnabled()) {
            return null;
        }

        const record = GM_getValue<unknown>(
            AUTOMATIC_CONSENT_STORAGE,
            null
        );

        if (!isAutomaticConsentRecord(record)) {
            return null;
        }

        const originalGrantId = record.grantId;

        const fingerprint =
            await createCredentialFingerprint(key);

        if (
            key !== apiKeyService.getKey() ||
            revision !== apiKeyService.getRevision() ||
            fingerprint !== record.credentialFingerprint
        ) {
            return null;
        }

        const context: AutomaticConsentContext =
            Object.freeze({
                credentialFingerprint: fingerprint,
                grantId: originalGrantId,
                credentialRevision: revision
            });
        
        contextCredentials.set(context, key);

        return isAutomaticConsentContextCurrent(context)
            ? context
            : null;
    } catch {
        return null;
    }
}