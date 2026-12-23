import type {
    PlayerResource
} from "../../../types/torn-api";

import type {
    PersistentPlayerSnapshot
} from "../../../types/player-state";

function sanitiseResource(
    resource: PlayerResource
): PlayerResource {
    return {
        current: resource.current,
        maximum: resource.maximum,

        ...(resource.regeneration
            ? {
                regeneration: {
                    increment:
                        resource.regeneration.increment,

                    intervalSeconds:
                        resource.regeneration.intervalSeconds,

                    nextTickSeconds:
                        resource.regeneration.nextTickSeconds,

                    fullTimeSeconds:
                        resource.regeneration.fullTimeSeconds
                }
            }
            : {})
    };
}

export function sanitisePlayerSnapshot(
    snapshot: PersistentPlayerSnapshot
): PersistentPlayerSnapshot {
    return {
        schemaVersion: snapshot.schemaVersion,

        credentialFingerprint:
            snapshot.credentialFingerprint,

        consentGrantId:
            snapshot.consentGrantId,

        bars: {
            fetchedAt: snapshot.bars.fetchedAt,

            bars: {
                energy: sanitiseResource(
                    snapshot.bars.bars.energy
                ),

                nerve: sanitiseResource(
                    snapshot.bars.bars.nerve
                ),

                happy: sanitiseResource(
                    snapshot.bars.bars.happy
                ),

                life: sanitiseResource(
                    snapshot.bars.bars.life
                )
            }
        },

        chain: {
            fetchedAt: snapshot.chain.fetchedAt,

            chain: {
                id: snapshot.chain.chain.id,

                current: snapshot.chain.chain.current,

                maximum: snapshot.chain.chain.maximum
            }
        }
    };
}