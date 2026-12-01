import type { CompanionTool } from "../types/tools";
import { chainTool } from "../ui/tools/chain-tool";
import { travelTool } from "../ui/tools/travel-tool";

const tools: CompanionTool[] = [
    chainTool,
    travelTool,
];

export function getTools(): readonly CompanionTool[] {
    return [...tools];
}

export function getToolById(
    id: string
): CompanionTool | undefined {
    return tools.find(tool => tool.id === id);
}

export function getToolsByCategory(
    cateogry: CompanionTool["category"]
): CompanionTool[] {
    return tools.filter(
        tool => tool.category === cateogry
    );
}