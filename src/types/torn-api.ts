export interface ApiKeyInfo {
    userId: number;
    accessLevel: number;
    accessType: string;
    selections: Record<string, string[]>;
}

export interface PlayerResource {
    current: number;
    maximum: number;
}

export interface PlayerBars {
    energy: PlayerResource;
    nerve: PlayerResource;
    happy: PlayerResource;
    life: PlayerResource;
}

export interface PlayerBarsSnapshot {
    bars: PlayerBars;
    fetchedAt: number;
}

export interface PlayerChain {
    id: number;
    current: number;
    maximum: number;
}

export interface PlayerChainSnapshot {
    chain: PlayerChain;
    fetchedAt: number;
}

export interface ApiResponseSnapshot {
    data: unknown;
    fetchedAt: number;
}

export interface ApiRequestOptions {
    forceRefresh?: boolean;
    canRequest?: () => boolean;
}

export interface ResourceRegeneration {
    increment: number;
    intervalSeconds: number;
    nextTickSeconds: number;
    fullTimeSeconds: number;
}

export interface PlayerResource {
    current: number;
    maximum: number;
    regeneration?: ResourceRegeneration;
}