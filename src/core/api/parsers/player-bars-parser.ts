import { ApiError } from
    "../api-error";

import type {
    PlayerBars,
    PlayerResource,
    ResourceRegeneration
} from "../../../types/torn-api";

function isRecord(
    value: unknown
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function isNonNegativeInteger(
    value: unknown
): value is number {
    return (
        typeof value === "number" &&
        Number.isSafeInteger(value) &&
        value >= 0
    );
}

function parseRegeneration(
    value: Record<string, unknown>
): ResourceRegeneration | undefined {
    const increment = value.increment;

    const interval = value.interval;

    const tickTime = value.tick_time;

    const fullTime = value.full_time;

    if (
        !isNonNegativeInteger(increment) ||
        !isNonNegativeInteger(interval) ||
        !isNonNegativeInteger(tickTime) ||
        !isNonNegativeInteger(fullTime) ||
        increment === 0 ||
        interval === 0 ||
        tickTime > interval
    ) {
        return undefined;
    }

    return {
        increment,
        intervalSeconds: interval,
        nextTickSeconds: tickTime,
        fullTimeSeconds: fullTime
    };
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

    const current = value.current;

    const maximum = value.maximum;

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

    const regeneration =
        parseRegeneration(value);

    return {
        current,
        maximum,
        ...(regeneration
            ? { regeneration }
            : {})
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

    return {
        energy: parseResource(
            data.bars.energy,
            "energy"
        ),

        nerve: parseResource(
            data.bars.nerve,
            "nerve"
        ),

        happy: parseResource(
            data.bars.happy,
            "happy"
        ),

        life: parseResource(
            data.bars.life,
            "life"
        )
    };
}