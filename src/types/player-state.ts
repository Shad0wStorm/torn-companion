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

export interface PlayerDataState {
    status: PlayerDataStatus;

    bars: PlayerBarsSnapshot | null;

    chain: PlayerChainSnapshot | null;

    error: string | null;

    failure?: {
        action: ApiErrorAction;
        code?: number;
    };
}