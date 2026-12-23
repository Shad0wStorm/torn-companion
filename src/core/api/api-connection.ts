import {
    ApiConnectionService
} from "./api-connection-service";

import {
    apiKeyService
} from "./credentials";

function hasConfiguredCredentials(): boolean {
    try {
        return apiKeyService.hasKey();
    } catch {
        return false;
    }
}

export const apiConnection =
    new ApiConnectionService(
        hasConfiguredCredentials()
    );

apiKeyService.subscribe(() => {
    apiConnection.reset(
        hasConfiguredCredentials()
    );
});