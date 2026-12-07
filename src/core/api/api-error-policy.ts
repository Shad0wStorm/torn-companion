import { ApiError } from "./api-error";

export type ApiErrorAction = 
    | "stop"
    | "backoff"
    | "retry";

export function getApiErrorAction(
    error: unknown
): ApiErrorAction {
    if (!(error instanceof ApiError)) {
        return "stop";
    }

    switch (error.code) {
        case 1:
        case 2:
        case 10:
        case 13:
        case 16:
        case 18:
            return "stop";

        case 5:
        case 8:
        case 9:
            return "backoff";

        case undefined:
            return "stop";
            
        default:
            return "stop";
    }
}

