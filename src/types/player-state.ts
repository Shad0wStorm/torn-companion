import type {
    PlayerBarsSnapshot,
    PlayerChainSnapshot
} from "./torn-api";

import type { ApiErrorAction } from "../core/api/api-error-policy";

export type PlayerDataStatus =
    | "idle"
    | "loading"
    | "ready"
    | "partial"
    | "error";

export type PlayerDataOrigin = "live" | "cache";

export interface PlayerDataState {
    status: PlayerDataStatus;

    bars: PlayerBarsSnapshot | null;

    chain: PlayerChainSnapshot | null;

    error: string | null;

    failure?: {
        action: ApiErrorAction;
        code?: number;
    };

    origin?: PlayerDataOrigin;
    barsStale?: boolean;
    chainStale?: boolean;
}

export interface PersistentPlayerSnapshot {
    schemaVersion: number;

    credentialFingerprint: string;

    consentGrantId: string;

    bars: PlayerBarsSnapshot;

    chain: PlayerChainSnapshot;
}

export type PlayerSnapshotFreshness = 
    | "fresh"
    | "stale"
    | "expired";

export interface CachedPlayerSnapshot {
    snapshot: PersistentPlayerSnapshot;

    freshness: Exclude<
        PlayerSnapshotFreshness,
        "expired"
        >;
        
    ageMs: number;
};