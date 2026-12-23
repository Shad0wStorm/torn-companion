export type ApiConnectionStatus = 
    | "not-configured"
    | "not-verified"
    | "connecting"
    | "connected"
    | "degraded"
    | "rate-limited"
    | "locally-rate-limited"
    | "connection-error"
    | "invalid-credentials";

export interface ApiConnectionState {
    status: ApiConnectionStatus;

    activeRequests: number;

    lastAttemptAt: number | null;

    lastSuccessAt: number | null;

    lastFailureAt: number | null;
    errorCode: number | null;
}