import type { PlayerResource } from "../../types/torn-api";
import { calculateResourceProgress } from "../../modules/calculators/resource-calculator";
import { formatNumber, formatPercentage } from "../../utils/formatters";
import { createResourceTimers } from "./resource-timers";

export type ResourceColour =
    | "energy"
    | "nerve"
    | "happy"
    | "life";

export function createResourceBar(
    name: string,
    resource: PlayerResource,
    colour: ResourceColour,
    fetchedAt?: number,
    compact = false
): HTMLElement {
    const result =
        calculateResourceProgress(resource);

    const container =
        document.createElement("div");

    container.className = "tc-resource";

    const heading =
        document.createElement("div");

    heading.className = "tc-resource-heading";

    const label =
        document.createElement("strong");

    label.textContent = name;

    const value =
        document.createElement("span");

    value.textContent =
        `${formatNumber(result.current)} / ` +
        `${formatNumber(result.maximum)}`;

    if (compact) {
        value.textContent +=
            ` (${formatPercentage(result.percentage)})`;
    }

    heading.append(label, value);

    const track =
        document.createElement("div");

    track.className = "tc-resource-track";

    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", name);
    track.setAttribute("aria-valuemin", "0");

    track.setAttribute(
        "aria-valuemax",
        String(result.maximum)
    );

    track.setAttribute(
        "aria-valuenow",
        String(
            Math.min(
                result.current,
                result.maximum
            )
        )
    );

    track.setAttribute(
        "aria-valuetext",
        `${result.current} of ${result.maximum}` +
        (result.isOverCapacity
            ? ", over capacity"
            : "")
    );

    const fill =
        document.createElement("div");

    fill.className =
        `tc-resource-fill tc-resource-${colour}`;

    fill.style.width = `${result.progress}%`;

    if (result.isOverCapacity) {
        fill.classList.add("tc-resource-overflow");
    }

    track.appendChild(fill);

    const details =
        document.createElement("small");

    details.textContent =
        `${formatPercentage(result.percentage)} full`;

    if (result.isOverCapacity) {
        details.textContent += " · Over capacity";
    }

    container.append(
        heading,
        track
    );

    if (!compact) {
        container.appendChild(details);
    } else if (result.isOverCapacity) {
        details.textContent = "Over capacity";
        container.appendChild(details);
    }

    if (fetchedAt !== undefined) {
        container.appendChild(
            createResourceTimers(
                resource,
                fetchedAt
            )
        );
    }

    return container;
}