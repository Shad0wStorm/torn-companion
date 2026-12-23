import { ApiError } from '../api-error';

import type { PlayerChain } from '../../../types/torn-api';

function isRecord(
    value: unknown,
): value is Record< string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

export function parsePlayerChain(
    data: unknown,

): PlayerChain {
    if (
        !isRecord(data) ||
        !isRecord(data.bars)
    ) {
        throw new ApiError(
            "Unexpected player bars response.",
        );
    }

    const chain = data.bars.chain;

    if (!isRecord(chain)) {
        throw new ApiError(
            "Chain information is unavailable.",
        );
    }

    const { id, current, max } = chain;

    if (
        typeof id !== "number" ||
        typeof current !== "number" ||
        typeof max !== "number" ||
        !Number.isSafeInteger(id) ||
        !Number.isSafeInteger(current) ||
        !Number.isSafeInteger(max) ||
        id < 0 ||
        current < 0 ||
        max < 0 
    ) {
        throw new ApiError(
            "Invalid chain information.",
        );
    }

    return {
        id,
        current,
        maximum: max
    };
}