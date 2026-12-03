export class ApiError extends Error {
    constructor(
        message: string,
        public readonly code?: number
    ) {
        super(message);

        this.name = "ApiError";
    }
}

export function getApiErrorMessage(
    code: number
): string {
    switch (code) {
        case 1:
            return "No API key was provided.";

        case 2:
            return "The API key is invalid.";
        
        case 5:
            return "Torn API request limit reached. Try again later.";

        case 8:
            return "API access is temporarily blocked.";

        case 9:
            return "The Torn API is currently unavailable.";

        case 10:
            return "The API key owner is in federal jail.";

        case 13:
            return "The API key is temporarily disabled.";

        case 16:
            return "The API key has insufficient permissions.";

        case 18:
            return "The API key has been paused.";

        default:
            return `Torn API error (${code}).`;
    }
}