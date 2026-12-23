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
    getCurrentPlayerCacheConsentGrantId,
    revokePlayerCacheConsent,
    subscribePlayerCacheConsent,
    synchronisePlayerCacheConsent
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
const PLAYER_CACHE_LOCK_NAME =
    "torn-companion:player-snapshot-lock";

const cacheLock =
    new BrowserExclusiveLock(
        PLAYER_CACHE_LOCK_NAME
    );

const cacheMaintenanceLock =
    new BrowserExclusiveLock(
        PLAYER_CACHE_LOCK_NAME,
        true
    );

export const playerCache =
    new CredentialBoundCache({
        credentials: apiKeyService,

        fingerprint:
            createCredentialFingerprint,

        hasConsent:
            hasPlayerCacheConsent,

        getCurrentConsentGrantId:
            getCurrentPlayerCacheConsentGrantId,

        cache: snapshotCache,

        lock: cacheLock,

        maintenanceLock:
            cacheMaintenanceLock
    });

apiKeyService.subscribe(event => {
    if (event.reason === "external") {
        return;
    }

    revokePlayerCacheConsent();
});

automaticRetrieval.subscribe((enabled, origin) => {
    if (origin === "external") {
        void synchronisePlayerCacheConsent();
        return;
    }

    if (!enabled) {
        revokePlayerCacheConsent();
    }
});

subscribePlayerCacheConsent((enabled, origin) => {
    if (!enabled && origin === "local") {
        void playerCache.invalidate();
    }
});