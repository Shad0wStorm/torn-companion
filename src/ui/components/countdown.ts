import { clock } from
    "../../core/time/clock";

import { calculateCountdown } from
    "../../modules/calculators/countdown-calculator";

import { formatDuration } from
    "../../utils/formatters";

import { registerComponentCleanup } from
    "./component-lifecycle";

export interface CountdownOptions {
    targetTimestamp: number;

    prefix?: string;

    completedText?: string;
}

export function createCountdown(
    options: CountdownOptions
): HTMLElement {
    const element =
        document.createElement("span");

    element.className = "tc-countdown";

    let unsubscribe:
        (() => void) | null = null;

    function update(timestamp: number): boolean {
        const result = calculateCountdown(
            options.targetTimestamp,
            timestamp
        );

        if (result.isComplete) {
            element.textContent =
                options.completedText ??
                "Complete";

            element.classList.add(
                "tc-countdown-complete"
            );

            unsubscribe?.();

            unsubscribe = null;

            return true;
        }

        element.textContent =
            `${options.prefix ?? ""}${
                formatDuration(
                    result.remainingSeconds
                )
            }`;

        return false;
    }

    const completed = update(
        clock.getCurrentTime()
    );

    if (!completed) {
        unsubscribe = clock.subscribe(
            timestamp => {
                update(timestamp);
            }
        );
    }

    registerComponentCleanup(
        element,
        () => {
            unsubscribe?.();

            unsubscribe = null;
        }
    );

    return element;
}