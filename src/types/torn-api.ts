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