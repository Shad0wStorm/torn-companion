import type { PlayerResource } from "../../types/torn-api";

export interface ResourceProgress {
    current: number;
    maximum: number;
    percentage: number;
    progress: number;
    remaining: number;
    isFull: boolean;
    isOverCapacity: boolean;
}

export function calculateResourceProgress(resource: PlayerResource): ResourceProgress {
    const { current, maximum } = resource;

    if (
        !Number.isFinite(current) ||
        !Number.isFinite(maximum) ||
        current < 0 ||
        maximum <= 0
    ) {
        throw new Error("Invalid resource values.");
    }

    const percentage = (current / maximum) * 100;

    return{
        current, 
        maximum,
        percentage,
        progress: Math.min(percentage, 100),
        remaining: Math.max(maximum - current, 0),
        isFull: current >= maximum,
        isOverCapacity: current > maximum
    };
}