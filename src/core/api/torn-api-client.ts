import { ApiError, getApiErrorMessage } from "./api-error";
import type { ApiTransport } from "./api-transport";
import type { ApiKeyInfo } from "../../types/torn-api";
import { RateLimiter } from "./rate-limiter";
import type { PlayerBarsSnapshot } from "../../types/torn-api";
import { parsePlayerBars } from "./parsers/player-bars-parser";
import type { PlayerChainSnapshot } from "../../types/torn-api";
import { parsePlayerChain } from "./parsers/player-chain-parser";

const BASE_URL = "https://api.torn.com/v2/";

function isRecord(
    value: unknown
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

export class TornApiClient {
    constructor(
        private readonly getApiKey: () => string | null,
        private readonly transport: ApiTransport,
        private readonly rateLimiter = new RateLimiter(),
        private readonly getCredentialRevision: () => number = () => 0
    ) {}

    private async request(endpoint: string): Promise<unknown> {
    const apiKey = this.getApiKey();

    if (!apiKey) {
        throw new ApiError(
            "No API key configured."
        );
    }

    const credentialRevision =
        this.getCredentialRevision();

    if (!this.rateLimiter.tryAcquire()) {
        throw new ApiError(
            "Companion request limit reached."
        );
    }

    const url = `${BASE_URL}${endpoint}`;

    const response = await this.transport(
        url,
        apiKey
    );

    if (
        credentialRevision !== this.getCredentialRevision() ||
        apiKey !== this.getApiKey()
    ) {
        throw new ApiError(
            "Credentials changed during the request. Refresh again."
        );
    }

    let data: unknown;

    try {
        data = JSON.parse(response.body);
    } catch {
        throw new ApiError(
            "Invalid response received from Torn."
        );
    }

    if (isRecord(data) && isRecord(data.error)) {
        const code = data.error.code;

        if (typeof code === "number") {
            throw new ApiError(
                getApiErrorMessage(code),
                code
            );
        }

        throw new ApiError(
            "Unknown Torn API error."
        );
    }

    if (
        response.status < 200 ||
        response.status >= 300
    ) {
        throw new ApiError(
            `HTTP request failed (${response.status}).`
        );
    }

    return data;
}

    public async verifyKey(): Promise<ApiKeyInfo> {
        const data = await this.request(
            "key/info"
        );

        if (
            !isRecord(data) ||
            !isRecord(data.info)
        ) {
            throw new ApiError(
                "Unexpected key information response."
            );
        }

        const info = data.info;

        if (
            !isRecord(info.user) ||
            !isRecord(info.access) ||
            !isRecord(info.selections)
        ) {
            throw new ApiError(
                "Incomplete key information response."
            );
        }

        if (
            typeof info.user.id !== "number" ||
            typeof info.access.level !== "number" ||
            typeof info.access.type !== "string"
        ) {
            throw new ApiError(
                "Invalid key information."
            );
        }

        const selections: Record<string, string[]> = {};

        for (const [key, value] of Object.entries(
            info.selections
        )) {
            if (
                !Array.isArray(value) ||
                !value.every(
                    item => typeof item === "string"
                )
            ) {
                throw new ApiError(
                    "Invalid API selection information."
                );
            }

            selections[key] = value;
        }

        return {
            userId: info.user.id,
            accessLevel: info.access.level,
            accessType: info.access.type,
            selections
        };
    }

    public async getPlayerBars(): Promise<PlayerBarsSnapshot> {
        const data = await this.request(
            "user/bars"
        );

        return {
            bars: parsePlayerBars(data),
            fetchedAt: Date.now()
        };
    }

    public async getPlayerChain(): Promise<PlayerChainSnapshot> {
        const data = await this.request(
            "user/bars"
        );

        return {
            chain: parsePlayerChain(data),
            fetchedAt: Date.now(),
        }
    }
}