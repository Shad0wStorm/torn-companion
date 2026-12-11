import {
    PlayerSnapshotCache
} from "./player-snapshot-cache";

import type {
    PlayerSnapshotStorage
} from "./player-snapshot-cache";

import {
    PLAYER_CACHE_POLICIES
} from "./player-cache-policies";

import {
    CredentialBoundCache
} from "./credential-bound-cache";

import {
    BrowserExclusiveLock
} from "../../concurrency/exclusive-lock";

import {
    apiKeyService
} from "../../api/credentials";

import {
    createCredentialFingerprint
} from "../../api/credential-fingerprint";

import {
    automaticRetrieval
} from "../../api/automatic-retrieval";

import {
    hasPlayerCacheConsent,
    hasCurrentPlayerCacheConsent,
    revokePlayerCacheConsent,
    subscribePlayerCacheConsent
} from "./player-cache-consent";

const storage: PlayerSnapshotStorage = {
    read(): unknown {
        return GM_getValue<unknown>(
            PLAYER_CACHE_POLICIES.STORAGE_KEY,
            null
        );
    },

    write(snapshot): void {
        GM_setValue(
            PLAYER_CACHE_POLICIES.STORAGE_KEY,
            snapshot
        );
    },

    remove(): void {
        GM_deleteValue(
            PLAYER_CACHE_POLICIES.STORAGE_KEY
        );
    }
};

const snapshotCache =
    new PlayerSnapshotCache(storage);

const cacheLock =
    new BrowserExclusiveLock(
        "torn-companion:player-snapshot-lock"
    );

const cacheMaintenanceLock =
    new BrowserExclusiveLock(
        "torn-componaion:player-snapshot-lock",
        true
    );

export const playerCache =
    new CredentialBoundCache({
        credentials: apiKeyService,

        fingerprint:
            createCredentialFingerprint,

        hasConsent:
            hasPlayerCacheConsent,

        hasCurrentConsent:
            hasCurrentPlayerCacheConsent,

        cache: snapshotCache,

        lock: cacheLock,

        maintenanceLock:
            cacheMaintenanceLock
    });

apiKeyService.subscribe(() => {
    revokePlayerCacheConsent();
});

automaticRetrieval.subscribe((enabled) => {
    if (!enabled) {
        revokePlayerCacheConsent();
    }
});

subscribePlayerCacheConsent((enabled) => {
    if (!enabled) {
        void playerCache.invalidate();
    }
})