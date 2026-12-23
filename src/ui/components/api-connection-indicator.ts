import { apiConnection } from "../../core/api/api-connection";

import type {
    ApiConnectionState,
    ApiConnectionStatus
} from "../../types/api-connection";

import {
    registerComponentCleanup
} from "./component-lifecycle";

interface ConnectionPresentation {
    label: string;
    colour: string;
}

const CONNECTION_PRESENTATIONS: Record<
    ApiConnectionStatus,
    ConnectionPresentation
> = {
    "not-configured": {
        label: "API not configured",
        colour: "neutral"
    },
    "not-verified": {
        label: "API not verified",
        colour: "warning"
    },
    "connecting": {
        label: "Connecting to API",
        colour: "info"
    },
    "connected": {
        label: "API connected",
        colour: "positive"
    },
    "degraded": {
        label: "API degraded",
        colour: "warning"
    },
    "rate-limited": {
        label: "Torn API rate limited",
        colour: "warning"
    },
    "locally-rate-limited": {
        label: "Companion rate limited",
        colour: "warning"
    },
    "connection-error": {
        label: "API connection error",
        colour: "negative"
    },
    "invalid-credentials": {
        label: "API credentials rejected",
        colour: "negative"
    }
};

export function createApiConnectionIndicator(): HTMLElement {
    const container = document.createElement("div");

    container.className = "tc-api-connection";

    const dot = document.createElement("span");

    dot.className = "tc-api-connection-dot";

    dot.setAttribute("aria-hidden", "true");

    const label = document.createElement("span");

    label.className = "tc-api-connection-label";

    label.setAttribute("role", "status");

    const timestamp = document.createElement("small");

    timestamp.className = "tc-api-connection-time";

    container.append(dot, label, timestamp);

    function render(state: ApiConnectionState): void {
        const presentation =
            CONNECTION_PRESENTATIONS[state.status];

        container.dataset.connectionStatus =
            state.status;

        container.dataset.connectionColour =
            presentation.colour;

        if (label.textContent !== presentation.label) {
            label.textContent = presentation.label;
        }

        timestamp.hidden =
            state.lastSuccessAt === null;

        timestamp.textContent =
            state.lastSuccessAt === null
                ? ""
                : `Last success: ${new Date(
                    state.lastSuccessAt
                ).toLocaleTimeString()}`;

        container.title =
            state.lastSuccessAt === null
                ? presentation.label
                : `${presentation.label} · ${timestamp.textContent}`;
    }

    const unsubscribe =
        apiConnection.subscribe(render);

    registerComponentCleanup(
        container,
        unsubscribe
    );

    render(apiConnection.getState());

    return container;
}