import { PlayerDataService } from "./player-data-service";
import { tornApi } from "../api/api";
import { apiKeyService } from "../api/credentials";
import { playerCache } from "./cache/player-cache";

export const playerData = new PlayerDataService(tornApi, playerCache);

apiKeyService.subscribe(() => {
    playerData.clear();
});