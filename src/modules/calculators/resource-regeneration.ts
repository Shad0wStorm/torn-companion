import type { PlayerResource } from
    "../../types/torn-api";

export type ResourceRegenerationResult =
    | {
        status: "unavailable";
    }
    | {
        status: "full";
    }
    | {
        status: "over-capacity";
        excess: number;
    }
    | {
        status: "regenerating";
        increment: number;
        nextTickAt: number;
        fullAt: number;
    };

export function calculateResourceRegeneration(
    resource: PlayerResource,
    fetchedAt: number
): ResourceRegenerationResult {
    if (
        !Number.isFinite(resource.current) ||
        !Number.isFinite(resource.maximum) ||
        resource.current < 0 ||
        resource.maximum <= 0 ||
        !Number.isFinite(fetchedAt) ||
        fetchedAt < 0
    ) {
        throw new Error(
            "Invalid resource regeneration input."
        );
    }

    if (resource.current > resource.maximum) {
        return {
            status: "over-capacity",
            excess:
                resource.current -
                resource.maximum
        };
    }

    if (resource.current === resource.maximum) {
        return {
            status: "full"
        };
    }

    const regeneration =
        resource.regeneration;

    if (!regeneration) {
        return {
            status: "unavailable"
        };
    }

    if (
        !Number.isSafeInteger(regeneration.increment) ||
        regeneration.increment <= 0 ||
        !Number.isSafeInteger(regeneration.intervalSeconds) ||
        regeneration.intervalSeconds <= 0 ||
        !Number.isSafeInteger(regeneration.nextTickSeconds) ||
        regeneration.nextTickSeconds < 0 ||
        regeneration.nextTickSeconds >
            regeneration.intervalSeconds ||
        !Number.isSafeInteger(regeneration.fullTimeSeconds) ||
        regeneration.fullTimeSeconds <= 0 ||
        regeneration.fullTimeSeconds <
            regeneration.nextTickSeconds
    ) {
        return {
            status: "unavailable"
        };
    }

    const nextTickAt =
        fetchedAt +
        regeneration.nextTickSeconds * 1000;

    const fullAt =
        fetchedAt +
        regeneration.fullTimeSeconds * 1000;

    if (
        !Number.isSafeInteger(nextTickAt) ||
        !Number.isSafeInteger(fullAt)
    ) {
        return {
            status: "unavailable"
        };
    }

    return {
        status: "regenerating",

        increment: Math.min(
            regeneration.increment,
            resource.maximum - resource.current
        ),

        nextTickAt,

        fullAt
    };
}