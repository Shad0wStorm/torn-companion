import { ApiError } from "./api-error";
import type { ApiConnectionStatus } from "../../types/api-connection";

export function classifyApiConnectionError(
    error: unknown,
    hasPreviousSuccess: boolean
): ApiConnectionStatus {
    if (error instanceof ApiError) {
        switch (error.code) {
            case 1:
            case 2:
            case 13:
            case 18:
                return "invalid-credentials";

            case 5:
                return "rate-limited";
            case 8:
            case 9:
            case 10:
            case 16:
                return "degraded";
        }
    }

    return hasPreviousSuccess ? "degraded" : "connection-error";
}