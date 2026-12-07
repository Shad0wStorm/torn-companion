import type {
    PlayerBarsSnapshot,
    PlayerChainSnapshot
} from "./torn-api";

export type PlayerDataStatus =
    | "idle"
    | "loading"
    | "ready"
    | "partial"
    | "error";

export interface PlayerDataState {
    status: PlayerDataStatus;

    bars: PlayerBarsSnapshot | null;

    chain: PlayerChainSnapshot | null;

    error: string | null;
}