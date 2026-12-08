import type { PlayerResource } from
    "../../types/torn-api";

import { calculateResourceRegeneration } from
    "../../modules/calculators/resource-regeneration";

import { formatNumber } from
    "../../utils/formatters";

import { createCountdown } from
    "./countdown";

export function createResourceTimers(
    resource: PlayerResource,
    fetchedAt: number
): HTMLElement {
    const container =
        document.createElement("div");

    container.className =
        "tc-resource-timers";

    const result =
        calculateResourceRegeneration(
            resource,
            fetchedAt
        );

    switch (result.status) {
        case "unavailable":
            container.hidden = true;

            return container;

        case "full":
            container.textContent =
                "Fully restored";

            return container;

        case "over-capacity":
            container.textContent =
                `${formatNumber(result.excess)} above maximum`;

            return container;

        case "regenerating": {
            const nextTick = createCountdown({
                targetTimestamp:
                    result.nextTickAt,

                prefix:
                    `+${formatNumber(result.increment)} in `,

                completedText:
                    "Awaiting update"
            });

            nextTick.classList.add(
                "tc-resource-next-tick"
            );

            const fullTime = createCountdown({
                targetTimestamp:
                    result.fullAt,

                prefix:
                    "Full in ",

                completedText:
                    "Full expected"
            });

            fullTime.classList.add(
                "tc-resource-full-time"
            );

            container.append(
                nextTick,
                fullTime
            );

            return container;
        }
    }
}