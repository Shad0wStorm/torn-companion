import type { ApiConnectionState } from "../../types/api-connection";

export function createApiConnectionState(
    hasCredentials: boolean
): ApiConnectionState {
    return {
        status: hasCredentials ? "not-verified" : "not-configured",

        activeRequests: 0,
        lastAttemptAt: null,
        lastSuccessAt: null,
        lastFailureAt: null,
        errorCode: null
    };
}