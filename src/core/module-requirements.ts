import type { CompanionModule } from "../types/modules";
import { selectedModules } from "../modules/selected-modules";

export function hasPlayerDataModules(
    modules: readonly Pick<CompanionModule,"requiresPlayerData">[] = selectedModules
): boolean {
    return modules.some(
        module => module.requiresPlayerData
    );
}