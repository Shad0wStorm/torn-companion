import { apiKeyService } from "./credentials";
import { userscriptTransport } from "./api-transport";
import { TornApiClient } from "./torn-api-client";

export const tornApi = new TornApiClient(
    () => apiKeyService.getKey(),
    userscriptTransport
);