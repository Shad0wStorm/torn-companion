import type { CompanionTool } from "../types/tools";
import type { CompanionModule } from "../types/modules";
import { selectedModules } from "../modules/selected-modules";
import { settingsTool } from "../ui/tools/settings-tool";

const tools: CompanionTool[] =[
    ...selectedModules.flatMap(module => module.tools),
    settingsTool
];

export function getModules(): readonly CompanionModule[] {
    return [ ...selectedModules ];
}

export function getTools(): readonly CompanionTool[] {
    return [ ...tools ];
}

export function getToolById(id: string): CompanionTool | undefined {
    return tools.find(tool => tool.id === id);
}

export function getToolsByCategory(category: CompanionTool["category"]): CompanionTool[] {
    return tools.filter(tool => tool.category === category);
}