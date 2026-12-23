import type { CompanionTool } from "./tools";

export interface CompanionModule {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    readonly tools: readonly CompanionTool[];
    readonly requiresPlayerData: boolean;
    readonly renderHome?: () => HTMLElement;
}