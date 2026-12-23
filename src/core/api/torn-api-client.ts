import { ApiError, getApiErrorMessage } from "./api-error";
import type { ApiTransport } from "./api-transport";
import type { ApiKeyInfo } from "../../types/torn-api";
import { RateLimiter } from "./rate-limiter";
import type { PlayerBarsSnapshot } from "../../types/torn-api";
import { parsePlayerBars } from "./parsers/player-bars-parser";
import type { PlayerChainSnapshot } from "../../types/torn-api";
import { parsePlayerChain } from "./parsers/player-chain-parser";
import { RequestCoordinator } from "./request-coordinator";
import { ResponseCache } from "./cache/response-cache";
import { CACHE_POLICIES } from "./cache/cache-policies";
import type { ApiResponseSnapshot, ApiRequestOptions } from "../../types/torn-api";
import type { ApiConnectionService } from "./api-connection-service";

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
    private readonly requestCoordinator = new RequestCoordinator<ApiResponseSnapshot>();
    private readonly responseCache = new ResponseCache<ApiResponseSnapshot>();

    private readonly authorisationScopes = new WeakMap<() => boolean, number>();
    private nextAuthorisationScope = 0;

    private credentialScope: {
        key: string | null;
        revision: number;
    } | null = null;

    constructor(
        private readonly getApiKey: () => string | null,
        private readonly transport: ApiTransport,
        private readonly rateLimiter = new RateLimiter(),
        private readonly getCredentialRevision: () => number = () => 0,
        private readonly connection?: ApiConnectionService
    ) { }

    private synchroniseCredentialScope(
        key: string | null,
        revision: number
    ): void {
        if (
            this.credentialScope?.key === key &&
            this.credentialScope?.revision === revision
        ) {
            return;
        }

        this.requestCoordinator.clear();
        this.responseCache.clear();

        this.credentialScope = {
            key,
            revision
        };
    }

    public invalidateCredentials(): void {
        this.requestCoordinator.clear();
        this.responseCache.clear()
        this.credentialScope = null;
    }

    private assertCredentialsUnchanged(
        key: string,
        revision: number
    ): void {
        if (
            key !== this.getApiKey() ||
            revision !== this.getCredentialRevision()
        ) {
            throw new ApiError(
                "Credentials changed during the request. Refresh again."
            );
        }
    }

    private getRequestKey(
        endpoint: string,
        canRequest?: () => boolean
    ): string {
        if (canRequest === undefined) {
            return `${endpoint}:manual`;
        }

        let scope = this.authorisationScopes.get(canRequest);

        if (scope === undefined) {
            scope = ++this.nextAuthorisationScope;

            this.authorisationScopes.set(
                canRequest,
                scope
            );
        }

        return `${endpoint}:automatic:${scope}`;
    }

    private assertRequestAuthorised(
        canRequest?: () => boolean
    ): void {
        if (canRequest === undefined) {
            return;
        }

        let authorised = false;

        try {
            authorised = canRequest() === true;
        } catch {
            // Fail closed when authorisation cannot be verified.
        }

        if (!authorised) {
            throw new ApiError(
                "Request authorisation is no longer valid."
            );
        }
    }
    private async request(
        endpoint: string,
        canRequest?: () => boolean
    ): Promise<ApiResponseSnapshot> {
        this.assertRequestAuthorised(canRequest);

        const apiKey = this.getApiKey();

        const credentialRevision =
            this.getCredentialRevision();

        this.synchroniseCredentialScope(
            apiKey,
            credentialRevision
        );

        if (!apiKey) {
            throw new ApiError(
                "No API key configured."
            );
        }

        const data = await this.requestCoordinator.execute(
            this.getRequestKey(endpoint, canRequest),
            () => this.executeRequest(
                endpoint,
                apiKey,
                credentialRevision,
                canRequest
            )
        );

        this.assertRequestAuthorised(canRequest);

        this.assertCredentialsUnchanged(
            apiKey,
            credentialRevision
        );

        return data;
    }

    private canReportConnectionOutcome(
        apiKey: string,
        credentialRevision: number,
        canRequest?: () => boolean
    ): boolean {
        try {
            this.assertCredentialsUnchanged(
                apiKey,
                credentialRevision
            );

            this.assertRequestAuthorised(canRequest);

            return true;
        } catch {
            return false;
        }
    }

    private async executeRequest(
        endpoint: string,
        apiKey: string,
        credentialRevision: number,
        canRequest?: () => boolean
    ): Promise<ApiResponseSnapshot> {
        this.assertRequestAuthorised(canRequest);

        this.assertCredentialsUnchanged(
            apiKey,
            credentialRevision
        );

        if (!this.rateLimiter.tryAcquire()) {
            this.connection?.reportLocalRateLimit();
            
            throw new ApiError(
                "Companion request limit reached."
            );
        }

        const request =
            this.connection?.beginRequest();

        try {
            const snapshot =
                await this.executeNetworkRequest(
                    endpoint,
                    apiKey,
                    credentialRevision,
                    canRequest
                );

            this.assertRequestAuthorised(canRequest);

            this.assertCredentialsUnchanged(
                apiKey,
                credentialRevision
            );

            if (request) {
                this.connection?.completeRequest(request);
            }

            return snapshot;
        } catch (error) {
            if (request) {
                if (
                    this.canReportConnectionOutcome(
                        apiKey,
                        credentialRevision,
                        canRequest
                    )
                ) {
                    this.connection?.failRequest(
                        request,
                        error
                    );
                } else {
                    this.connection?.cancelRequest(
                        request
                    );
                }
            }

            throw error;
        } finally {
            if (request) {
                this.connection?.cancelRequest(request);
            }
        }
    }

    private async executeNetworkRequest(
        endpoint: string,
        apiKey: string,
        credentialRevision: number,
        canRequest?: () => boolean
    ): Promise<ApiResponseSnapshot> {
        const url = `${BASE_URL}${endpoint}`;

        let response;

        try {
            this.assertRequestAuthorised(canRequest);

            this.assertCredentialsUnchanged(
                apiKey,
                credentialRevision
            );

            response = await this.transport(
                url,
                apiKey
            );
        } catch (error) {
            this.assertCredentialsUnchanged(
                apiKey,
                credentialRevision
            );

            throw error;
        }

        this.assertCredentialsUnchanged(
            apiKey,
            credentialRevision
        );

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

        return {
            data,
            fetchedAt: Date.now()
        };
    }

    public async verifyKey(): Promise<ApiKeyInfo> {
        const { data } = await this.request("key/info");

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
    private async getPlayerSnapshot(
        options: ApiRequestOptions
    ): Promise<ApiResponseSnapshot> {
        this.assertRequestAuthorised(options.canRequest);

        const endpoint = "user/bars";
        const apiKey = this.getApiKey();
        const revision = this.getCredentialRevision();
        this.synchroniseCredentialScope(
            apiKey,
            revision
        );

        if (!apiKey) {
            throw new ApiError(
                "No API key configured."
            );
        }

        if (!options.forceRefresh) {
            const cached = this.responseCache.get(endpoint);

            if (cached) {
                this.assertCredentialsUnchanged(
                    apiKey,
                    revision
                );

                return cached.data;
            }
        }

        const snapshot = await this.request(
            endpoint,
            options.canRequest
        );

        this.assertRequestAuthorised(options.canRequest);

        this.assertCredentialsUnchanged(
            apiKey,
            revision
        );

        try {
            parsePlayerBars(snapshot.data);
            parsePlayerChain(snapshot.data);

            const existing = this.responseCache.get(endpoint);

            if (
                !existing ||
                existing.data.fetchedAt <
                snapshot.fetchedAt
            ) {
                this.responseCache.set(
                    endpoint,
                    snapshot,
                    CACHE_POLICIES.PLAYER_BARS
                );
            }
        } catch (error) {
            if (!(error instanceof ApiError)) {
                throw error;
            }

            // Do not cache incomplete or invalid
            // player responses.
            this.responseCache.invalidate(endpoint);
        }

        return snapshot;
    }

    public async getPlayerBars(
        options: ApiRequestOptions = {
            forceRefresh: true
        }
    ): Promise<PlayerBarsSnapshot> {
        const apiKey = this.getApiKey();

        const revision =
            this.getCredentialRevision();

        const snapshot =
            await this.getPlayerSnapshot(options);
        this.assertRequestAuthorised(options.canRequest);

        if (!apiKey) {
            throw new ApiError(
                "No API key configured."
            );
        }

        this.assertCredentialsUnchanged(
            apiKey,
            revision
        );

        return {
            bars: parsePlayerBars(snapshot.data),
            fetchedAt: snapshot.fetchedAt
        };
    }

    public async getPlayerChain(
        options: ApiRequestOptions = {
            forceRefresh: true
        }
    ): Promise<PlayerChainSnapshot> {
        const apiKey = this.getApiKey();

        const revision =
            this.getCredentialRevision();

        const snapshot =
            await this.getPlayerSnapshot(options);

        this.assertRequestAuthorised(options.canRequest);

        if (!apiKey) {
            throw new ApiError(
                "No API key configured."
            );
        }

        this.assertCredentialsUnchanged(
            apiKey,
            revision
        );

        return {
            chain: parsePlayerChain(snapshot.data),
            fetchedAt: snapshot.fetchedAt
        };
    }
}