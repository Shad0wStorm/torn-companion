import type { CompanionModule } from "../../types/modules";

import { playerDashboardTool } from "../../ui/tools/player-dashboard-tool";

export const playerDashboardModule: CompanionModule = {
    id: "player-dashboard",
    name: "Player Dashboard",
    description: "Live player resources and status",
    tools: [
        playerDashboardTool
    ],
    requiresPlayerData: true
};