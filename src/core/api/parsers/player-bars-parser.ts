import { ApiError } from "../api-error";
import type { PlayerBars, PlayerResource } from "../../../types/torn-api";

function isRecord(
    value: unknown
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function parseResource(
    value: unknown,
    name: string
): PlayerResource {
    if (!isRecord(value)) {
        throw new ApiError(
            `Missing ${name} resource information.`
        );
    }

    const { current, maximum } = value;

    if (
        typeof current !== "number" ||
        typeof maximum !== "number" ||
        !Number.isFinite(current) ||
        !Number.isFinite(maximum) ||
        current < 0 ||
        maximum <= 0
    ) {
        throw new ApiError(
            `Invalid ${name} resource information.`
        );
    }

    return {
        current,
        maximum
    };
}

export function parsePlayerBars(
    data: unknown
): PlayerBars {
    if (
        !isRecord(data) ||
        !isRecord(data.bars)
    ) {
        throw new ApiError(
            "Unexpected player bars response."
        );
    }

    const bars = data.bars;

    return {
        energy: parseResource(
            bars.energy,
            "energy"
        ),

        nerve: parseResource(
            bars.nerve,
            "nerve"
        ),

        happy: parseResource(
            bars.happy,
            "happy"
        ),

        life: parseResource(
            bars.life,
            "life"
        )
    };
}