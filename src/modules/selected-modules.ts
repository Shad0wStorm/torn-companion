import type { CompanionModule } from "../types/modules";
import { playerDashboardModule } from "./player-dashboard";
import { chainCalculatorModule } from "./chain-calculator";
import { travelCalculatorModule } from "./travel-calculator";

export const selectedModules: readonly CompanionModule[] = [
    playerDashboardModule,
    chainCalculatorModule,
    travelCalculatorModule
];