import { apiKeyService } from "../../api/credentials";
import { getCurrentAutomaticConsentGrantId } from "../../api/automatic-retrieval";
import { createConsentGrantId } from "../../api/consent-grant";
import { isPlayerCacheConsentRecord } from "../../api/consent-record";
import { createCredentialFingerprint } from "../../api/credential-fingerprint";
import { EventService } from "../../events/event-service";
import type { PreferenceChangeOrigin } from "../../api/automatic-retrieval-settings";
import { captureAutomaticConsentContext, isAutomaticConsentContextCurrent } from "../../api/automatic-consent-context";

export const PLAYER_CACHE_CONSENT_STORAGE =
    "torn-companion:player-cache-consent";

interface PlayerCacheConsentChange {
    enabled: boolean;
    origin: PreferenceChangeOrigin;
}

const changes = new EventService<PlayerCacheConsentChange>();

let generation = 0;
let locallyBlocked = false;
let revocationFailed = false;

function readPlayerCacheConsentGrantId(
    fingerprint: string
): string | null {
    try {
        const automaticGrantId =
            getCurrentAutomaticConsentGrantId(
                fingerprint
            );

        if (automaticGrantId === null) {
            return null;
        }

        const consent = GM_getValue<unknown>(
            PLAYER_CACHE_CONSENT_STORAGE,
            null
        );

        if (
            !isPlayerCacheConsentRecord(consent) ||

            consent.credentialFingerprint !==
            fingerprint ||

            consent.automaticGrantId !==
            automaticGrantId
        ) {
            return null;
        }

        return consent.grantId;
    } catch {
        return null;
    }
}

export function getCurrentPlayerCacheConsentGrantId(
    fingerprint: string
): string | null {
    if (locallyBlocked || revocationFailed) {
        return null;
    }

    return readPlayerCacheConsentGrantId(
        fingerprint
    );
}

export function hasCurrentPlayerCacheConsent(
    fingerprint: string
): boolean {
    return (
        getCurrentPlayerCacheConsentGrantId(
            fingerprint
        ) !== null
    );
}

export async function hasPlayerCacheConsent():
    Promise<boolean> {
    try {
        const key = apiKeyService.getKey();
        const revision = apiKeyService.getRevision();
        const currentGeneration = generation;

        if (!key) {
            return false;
        }

        const fingerprint =
            await createCredentialFingerprint(key);

        return (
            key === apiKeyService.getKey() &&

            revision === apiKeyService.getRevision() &&

            currentGeneration === generation &&

            hasCurrentPlayerCacheConsent(fingerprint)
        );
    } catch {
        return false;
    }
}

export function revokePlayerCacheConsent(): boolean {
    generation++;
    locallyBlocked = true;

    let removed = false;
    let invalidated = false;

    try {
        GM_deleteValue(
            PLAYER_CACHE_CONSENT_STORAGE
        );

        removed = true;
    } catch {
        // Keep local cache access blocked.
    }

    if (!removed) {
        try {
            GM_setValue(
                PLAYER_CACHE_CONSENT_STORAGE,
                null
            );

            invalidated = true;
        } catch {
            // Keep local cache access blocked.
        }
    }

    revocationFailed = !(
        removed || invalidated
    )

    changes.emit({
        enabled: false,
        origin: "local"
    });

    return removed || invalidated;
}

export async function enablePlayerCacheConsent():
    Promise<boolean> {
    const currentGeneration = ++generation;

    try {
        const context =
            await captureAutomaticConsentContext();

        if (
            context === null ||
            currentGeneration !== generation ||
            !isAutomaticConsentContextCurrent(context)
        ) {
            return false;
        }

        const fingerprint =
            context.credentialFingerprint;

        const automaticGrantId =
            context.grantId;

        const existingGrantId =
            getCurrentPlayerCacheConsentGrantId(
                fingerprint
            );

        if (existingGrantId !== null) {
            return true;
        }

        const grantId = createConsentGrantId();

        GM_setValue(
            PLAYER_CACHE_CONSENT_STORAGE,
            {
                credentialFingerprint: fingerprint,
                automaticGrantId,
                grantId
            }
        );

        locallyBlocked = false;
        revocationFailed = false;

        if (
            getCurrentPlayerCacheConsentGrantId(
                fingerprint
            ) !== grantId
        ) {
            locallyBlocked = true;
            revocationFailed = true;

            return false;
        }

        changes.emit({
            enabled: true,
            origin: "local"
        });

        return true;
    } catch {
        return false;
    }
}


export function subscribePlayerCacheConsent(
    listener: (
        enabled: boolean,
        origin: PreferenceChangeOrigin
    ) => void
): () => void {
    return changes.subscribe(change => {
        listener(
            change.enabled,
            change.origin
        );
    });
}

export async function synchronisePlayerCacheConsent(): Promise<void> {
    const currentGeneration = ++generation;

    locallyBlocked = true;

    try {
        const key = apiKeyService.getKey();
        const revision = apiKeyService.getRevision();
        if (!key) {
            return;
        }

        const fingerprint = await createCredentialFingerprint(key);

        if (
            currentGeneration !== generation ||
            key !== apiKeyService.getKey() ||
            revision !== apiKeyService.getRevision()
        ) {
            return;
        }

        locallyBlocked = (
            revocationFailed ||
            readPlayerCacheConsentGrantId(
                fingerprint
            ) === null
        );
    } catch {
        // Fail closed if consent cannot be verified.
    } finally {
        if (currentGeneration === generation) {
            changes.emit({
                enabled: !locallyBlocked,
                origin: "external"
            });
        }
    }
}