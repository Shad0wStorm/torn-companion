import type {
    PlayerDataState
} from "../../types/player-state";

export function createCachedDataIndicator(
    state: PlayerDataState
): HTMLElement {
    const indicator = document.createElement("p");

    indicator.className = "tc-cached-data-indicator";

    indicator.hidden = state.origin !== "cache";

    if (state.origin === "cache") {
        indicator.textContent =
            "Cached data — awaiting live refresh.";
    }

    return indicator;
}