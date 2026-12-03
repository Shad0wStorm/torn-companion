export interface ApiKeyInfo {
    userId: number;
    accessLevel: number;
    accessType: string;
    selections: Record<string, string[]>;
}