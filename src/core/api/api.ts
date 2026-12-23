import { apiKeyService } from "./credentials";
import { userscriptTransport } from "./api-transport";
import { TornApiClient } from "./torn-api-client";
import { RateLimiter } from "./rate-limiter";
import { apiConnection } from "./api-connection";

export const tornApi = new TornApiClient(
    () => apiKeyService.getKey(),
    userscriptTransport,
    new RateLimiter(),
    () => apiKeyService.getRevision(),
    apiConnection
);

apiKeyService.subscribe(() => {
    tornApi.invalidateCredentials();
});