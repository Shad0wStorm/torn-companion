export interface CountdownResult {
    remainingSeconds: number;
    isComplete: boolean;
}

export function calculateCountdown(
    targetTimestamp: number,
    currentTimestamp: number = Date.now()
): CountdownResult {
    if (
        !Number.isFinite(targetTimestamp) ||
        !Number.isFinite(currentTimestamp) ||
        targetTimestamp < 0 ||
        currentTimestamp < 0
    ) {
        throw new Error("Invalid countdown timestamps.");
    }

    const remainingSeconds = Math.max(
        0,
        Math.ceil(
            (targetTimestamp - currentTimestamp) / 1000
        )
    );

    return {
        remainingSeconds,
        isComplete: remainingSeconds === 0
    };
}