import {
    isConsentGrantId
} from "./consent-grant";

export interface AutomaticConsentRecord {
    credentialFingerprint: string;
    grantId: string;
}

export interface PlayerCacheConsentRecord
    extends AutomaticConsentRecord {
    automaticGrantId: string;
}

function isRecord(
    value: unknown
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

export function isAutomaticConsentRecord(
    value: unknown
): value is AutomaticConsentRecord {
    return (
        isRecord(value) &&

        typeof value.credentialFingerprint === "string" &&

        value.credentialFingerprint.length === 64 &&

        /^[a-f0-9]{64}$/.test(
            value.credentialFingerprint
        ) &&

        isConsentGrantId(value.grantId)
    );
}

export function isPlayerCacheConsentRecord(
    value: unknown
): value is PlayerCacheConsentRecord {
    return (
        isRecord(value) &&

        isAutomaticConsentRecord(value) &&

        isConsentGrantId(value.automaticGrantId)
    );
}