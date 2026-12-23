import type { CompanionModule } from "../../types/modules";

import { playerDashboardTool } from "../../ui/tools/player-dashboard-tool";
import { createPlayerOverview } from "../../ui/components/player-overview";

export const playerDashboardModule: CompanionModule = {
    id: "player-dashboard",
    name: "Player Dashboard",
    description: "Live player resources and status",
    tools: [
        playerDashboardTool
    ],
    requiresPlayerData: true,
    renderHome: createPlayerOverview
};