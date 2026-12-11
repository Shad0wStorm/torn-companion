import { apiKeyService } from "../../api/credentials";

import {
    hasAutomaticRetrievalConsent,
    hasCurrentAutomaticRetrievalConsent
} from "../../api/automatic-retrieval";

import {
    createCredentialFingerprint
} from "../../api/credential-fingerprint";

import {
    EventService
} from "../../events/event-service";

export const PLAYER_CACHE_CONSENT_STORAGE =
    "torn-companion:player-cache-consent";

const changes = new EventService<boolean>();

let generation = 0;
let locallyBlocked = false;

export function hasCurrentPlayerCacheConsent(
    fingerprint: string
): boolean {
    try {
        return (
            !locallyBlocked &&

            hasCurrentAutomaticRetrievalConsent(
                fingerprint
            ) &&

            GM_getValue<unknown>(
                PLAYER_CACHE_CONSENT_STORAGE,
                null
            ) === fingerprint
        );
    } catch {
        return false;
    }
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

    try {
        GM_deleteValue(
            PLAYER_CACHE_CONSENT_STORAGE
        );

        removed = true;
    } catch {
        // Keep local cache access blocked.
    }

    changes.emit(false);

    return removed;
}

export async function enablePlayerCacheConsent():
    Promise<boolean> {
    const currentGeneration = ++generation;

    try {
        const key = apiKeyService.getKey();
        const revision = apiKeyService.getRevision();

        if (
            !key ||
            !await hasAutomaticRetrievalConsent()
        ) {
            return false;
        }

        const fingerprint =
            await createCredentialFingerprint(key);

        if (
            currentGeneration !== generation ||

            key !== apiKeyService.getKey() ||

            revision !== apiKeyService.getRevision() ||

            !hasCurrentAutomaticRetrievalConsent(
                fingerprint
            )
        ) {
            return false;
        }

        GM_setValue(
            PLAYER_CACHE_CONSENT_STORAGE,
            fingerprint
        );

        locallyBlocked = false;

        changes.emit(true);

        return true;
    } catch {
        return false;
    }
}

export function subscribePlayerCacheConsent(
    listener: (enabled: boolean) => void
): () => void {
    return changes.subscribe(listener);
}