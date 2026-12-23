import type {
    PersistentPlayerSnapshot
} from "../../src/types/player-state";

import {
    PLAYER_CACHE_POLICIES
} from "../../src/core/player/cache/player-cache-policies";

export const TEST_TIMESTAMP = 1000000;

export const TEST_FINGERPRINT = "a".repeat(64);

export const OTHER_FINGERPRINT = "b".repeat(64);

export const TEST_CONSENT_GRANT_ID = "11111111-1111-4111-8111-111111111111";

export const OTHER_CONSENT_GRANT_ID = "22222222-2222-4222-8222-222222222222";

export function createPlayerSnapshot(
    fetchedAt: number = TEST_TIMESTAMP,
    credentialFingerprint: string = TEST_FINGERPRINT,
    consentGrantId: string = TEST_CONSENT_GRANT_ID
): PersistentPlayerSnapshot {
    return {
        schemaVersion:
            PLAYER_CACHE_POLICIES.SCHEMA_VERSION,

        credentialFingerprint,

        consentGrantId,

        bars: {
            fetchedAt,

            bars: {
                energy: {
                    current: 205,
                    maximum: 150,

                    regeneration: {
                        increment: 5,
                        intervalSeconds: 600,
                        nextTickSeconds: 271,
                        fullTimeSeconds: 0
                    }
                },

                nerve: {
                    current: 19,
                    maximum: 61,

                    regeneration: {
                        increment: 1,
                        intervalSeconds: 300,
                        nextTickSeconds: 271,
                        fullTimeSeconds: 12571
                    }
                },

                happy: {
                    current: 3450,
                    maximum: 3450
                },

                life: {
                    current: 3337,
                    maximum: 3337
                }
            }
        },

        chain: {
            fetchedAt,

            chain: {
                id: 0,
                current: 0,
                maximum: 10
            }
        }
    };
}