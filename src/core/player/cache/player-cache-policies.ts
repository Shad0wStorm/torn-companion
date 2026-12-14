import { API_POLICIES } from "../../api/api-policies";

export const PLAYER_CACHE_POLICIES = {
    SCHEMA_VERSION: 2,

    FRESHNESS_MS:
        API_POLICIES.PLAYER_REFRESH_INTERVAL_MS,
    
    MAX_AGE_MS: 5 * 60 * 1000,

    STORAGE_KEY:
        "torn-companion:player-snapshot"
} as const;