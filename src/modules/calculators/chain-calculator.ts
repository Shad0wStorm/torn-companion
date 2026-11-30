export const CHAIN_MILESTONES = [
    10,
    25,
    50,
    100,
    250,
    500,
    1000,
    2500,
    5000,
    10000,
    25000,
    50000,
    100000,
] as const;

export interface ChainResult {
    currentChain: number;
    nextMilestone: number | null;
    hitsRemaining: number;
    bonusRespect: number;
    progress: number;
    isComplete:  boolean;
}

export function calculateChain(
    currentChain: number
) : ChainResult {
    if (
        !Number.isInteger(currentChain) ||
        currentChain < 0 || 
        currentChain > 100000
    ) {
        throw new RangeError(
            "Chain count must be a whole number between 0 and 100,000."
        );
    }

    const milstoneIndex = CHAIN_MILESTONES.findIndex(
        milestone => milestone > currentChain
    );

    if (milstoneIndex === -1) {
        return {
            currentChain,
            nextMilestone: null,
            hitsRemaining: 0,
            bonusRespect: 0,
            progress: 100,
            isComplete: true

        };
    }

    const nextMilestone =
        CHAIN_MILESTONES[milstoneIndex];

    return {
        currentChain,
        nextMilestone,
        hitsRemaining: nextMilestone - currentChain,
        bonusRespect: 10 * Math.pow(2, milstoneIndex),
        progress: (currentChain / nextMilestone) * 100,
        isComplete: false
    };
}