import type { PersistentPlayerSnapshot } from "../../../types/player-state";
import type {
    PlayerResource,
    PlayerBarsSnapshot,
    PlayerChainSnapshot,
    ResourceRegeneration } from "../../../types/torn-api";
import { PLAYER_CACHE_POLICIES } from "./player-cache-policies";
import { isConsentGrantId } from "../../api/consent-grant";

function isRecord(
    value: unknown
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function isNonNegativeNumber(
    value: unknown
): value is number {
    return (
        typeof value === "number" &&
        Number.isFinite(value) &&
        value >= 0
    );
}

function isNonNegativeInteger(
    value: unknown
): value is number {
    return (
        typeof value === "number" &&
        Number.isSafeInteger(value) &&
        value >= 0
    );
}

export function isCredentialFingerprint(
    value: unknown
): value is string {
    return (
        typeof value === "string" &&
        /^[a-f0-9]{64}$/.test(value)
    );
}

function isRegeneration(
    value: unknown
): value is ResourceRegeneration {
    if (!isRecord(value)) {
        return false;
    }

    return (
        isNonNegativeInteger(value.increment) &&
        value.increment > 0 &&

        isNonNegativeInteger(value.intervalSeconds) &&
        value.intervalSeconds > 0 &&

        isNonNegativeInteger(value.nextTickSeconds) &&
        value.nextTickSeconds <= value.intervalSeconds &&

        isNonNegativeInteger(value.fullTimeSeconds)
    );
}

function isPlayerResource(
    value: unknown
): value is PlayerResource {
    if (!isRecord(value)) {
        return false;
    }

    return (
        isNonNegativeNumber(value.current) &&

        isNonNegativeNumber(value.maximum) &&
        value.maximum > 0 &&

        (
            value.regeneration === undefined ||
            isRegeneration(value.regeneration)
        )
    );
}

function isBarsSnapshot(
    value: unknown
): value is PlayerBarsSnapshot {
    if (
        !isRecord(value) ||
        !isRecord(value.bars)
    ) {
        return false;
    }

    return (
        isNonNegativeInteger(value.fetchedAt) &&

        isPlayerResource(value.bars.energy) &&
        isPlayerResource(value.bars.nerve) &&
        isPlayerResource(value.bars.happy) &&
        isPlayerResource(value.bars.life)
    );
}

function isChainSnapshot(
    value: unknown
): value is PlayerChainSnapshot {
    if (
        !isRecord(value) ||
        !isRecord(value.chain)
    ) {
        return false;
    }

    return (
        isNonNegativeInteger(value.fetchedAt) &&

        isNonNegativeInteger(value.chain.id) &&
        isNonNegativeInteger(value.chain.current) &&
        isNonNegativeInteger(value.chain.maximum)
    );
}

export function isPersistentPlayerSnapshot(
    value: unknown
): value is PersistentPlayerSnapshot {
    if (!isRecord(value)) {
        return false;
    }

    return (
        value.schemaVersion ===
            PLAYER_CACHE_POLICIES.SCHEMA_VERSION &&

        isCredentialFingerprint(
            value.credentialFingerprint
        ) &&

        isConsentGrantId(
            value.consentGrantId
        ) &&
        
        isBarsSnapshot(value.bars) &&

        isChainSnapshot(value.chain)
    );
}