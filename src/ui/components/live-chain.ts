import { playerData } from "../../core/player/player-data";
import { apiKeyService } from "../../core/api/credentials";
import { bindPlayerState } from "./player-state-binding";
import { formatNumber } from "../../utils/formatters";
import { requireElement } from "../../utils/dom";
import type { PlayerDataState } from "../../types/player-state";

export function createLiveChain(
    onUseChain: (current: number) => void
): HTMLElement {
    const container =
        document.createElement("section");

    container.className = "tc-live-chain";

    container.innerHTML = `
        <h4>Live faction chain</h4>

        <div
            data-chain-status
            aria-live="polite"
        ></div>

        <div
            class="tc-live-chain-value"
            data-chain-value
        ></div>

        <small data-chain-updated></small>

        <button
            class="tc-full-width"
            data-action="refresh-chain"
        >
            Refresh live chain
        </button>

        <button
            class="tc-full-width"
            data-action="use-chain"
            disabled
        >
            Use live chain in calculator
        </button>
    `;

    const status =
        requireElement<HTMLDivElement>(
            container,
            "[data-chain-status]"
        );

    const value =
        requireElement<HTMLDivElement>(
            container,
            "[data-chain-value]"
        );

    const updated =
        requireElement<HTMLElement>(
            container,
            "[data-chain-updated]"
        );

    const refreshButton =
        requireElement<HTMLButtonElement>(
            container,
            '[data-action="refresh-chain"]'
        );

    const useButton =
        requireElement<HTMLButtonElement>(
            container,
            '[data-action="use-chain"]'
        );

    let renderedKey: string | null = null;

    let renderedRevision: number | null = null;

    function renderState(
        state: PlayerDataState
    ): void {
        value.textContent = "";

        updated.textContent = "";

        status.className = "";

        useButton.disabled = true;

        renderedKey = null;

        renderedRevision = null;

        refreshButton.disabled =
            state.status === "loading";

        refreshButton.textContent =
            state.status === "loading"
                ? "Loading..."
                : "Refresh live chain";

        if (state.status === "idle") {
            status.textContent =
                "Live chain has not been loaded.";

            return;
        }

        if (
            state.status === "loading" &&
            !state.chain
        ) {
            status.textContent =
                "Retrieving live chain...";

            status.className = "tc-warning";

            return;
        }

        if (!state.chain) {
            status.textContent =
                state.error ??
                "Live chain unavailable.";

            status.className = "tc-negative";

            return;
        }

        try {
            renderedKey =
                apiKeyService.getKey();

            renderedRevision =
                apiKeyService.getRevision();
        } catch {
            status.textContent =
                "Credential storage unavailable.";

            status.className = "tc-negative";

            return;
        }

        if (!renderedKey) {
            status.textContent =
                "No API key configured.";

            status.className = "tc-negative";

            return;
        }

        const { chain, fetchedAt } =
            state.chain;

        value.textContent =
            `${formatNumber(chain.current)} / ${formatNumber(chain.maximum)
            }`;

        if (state.status === "loading") {
            status.textContent =
                "Updating live chain...";

            status.className = "tc-warning";

            refreshButton.textContent = "Updating...";
        } else if (
            state.status === "error" ||
            state.chainStale === true
        ) {
            status.textContent =
                "Refresh incomplete. Chain may be out of date.";

            status.className = "tc-warning";
        } else if (state.origin === "cache") {
            status.textContent =
                "Cached chain — awaiting live refresh.";

            status.className = "tc-warning";
        } else {
            status.textContent =
                chain.current > 0
                    ? "Live chain retrieved."
                    : "No current chain hits.";

            status.className = "tc-positive";
        }

        updated.textContent =
            `Last updated: ${new Date(fetchedAt)
                .toLocaleTimeString()
            }`;

        useButton.disabled =
            chain.current > 100_000 ||
            state.status === "loading" ||
            state.status === "error" ||
            state.chainStale === true ||
            state.origin === "cache";
    }

    refreshButton.addEventListener(
        "click",
        () => {
            void playerData.refresh({
                forceRefresh: true
            });
        }
    );

    useButton.addEventListener(
        "click",
        () => {
            const state =
                playerData.getState();

            if (
                !state.chain ||
                useButton.disabled ||
                state.status === "loading" ||
                state.status === "error" ||
                state.chainStale === true ||
                state.origin === "cache" ||
                state.chain.chain.current > 100_000
            ) {
                return;
            }

            try {
                if (
                    !renderedKey ||
                    renderedKey !==
                    apiKeyService.getKey() ||
                    renderedRevision !==
                    apiKeyService.getRevision()
                ) {
                    playerData.clear();

                    status.textContent =
                        "Live chain unavailable. Refresh again.";

                    status.className =
                        "tc-negative";

                    return;
                }

                onUseChain(
                    state.chain.chain.current
                );
            } catch {
                playerData.clear();

                status.textContent =
                    "Live chain unavailable. Refresh again.";

                status.className =
                    "tc-negative";
            }
        }
    );

    bindPlayerState(
        container,
        renderState
    );

    return container;
}