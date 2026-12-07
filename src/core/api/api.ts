import { apiKeyService } from "./credentials";
import { userscriptTransport } from "./api-transport";
import { TornApiClient } from "./torn-api-client";
import { RateLimiter } from "./rate-limiter";

export const tornApi = new TornApiClient(
    () => apiKeyService.getKey(),
    userscriptTransport,
    new RateLimiter(),
    () => apiKeyService.getRevision()
);

apiKeyService.subscribe(() => {
    tornApi.invalidateCredentials();
});