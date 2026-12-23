import type { CompanionModule } from "../../types/modules";
import { travelTool } from "../../ui/tools/travel-tool";

export const travelCalculatorModule: CompanionModule = {
    id: "travel-calculator",
    name: "Travel Calculator",
    description: "Travel profitability calculations.",
    tools: [ travelTool ],
    requiresPlayerData: false
};