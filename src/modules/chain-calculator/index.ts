import type { CompanionModule } from "../../types/modules";
import { chainTool } from "../../ui/tools/chain-tool";

export const chainCalculatorModule: CompanionModule = {
    id: "chain-calculator",
    name: "Chain Calculator",
    description: "Faction chain planning and live chain information",
    tools: [ chainTool ],
    requiresPlayerData: true
};

