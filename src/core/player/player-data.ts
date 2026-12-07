import { PlayerDataService } from
    "./player-data-service";

import { tornApi } from
    "../api/api";

import { apiKeyService } from
    "../api/credentials";

export const playerData =
    new PlayerDataService(tornApi);

apiKeyService.subscribe(() => {
    playerData.clear();
});