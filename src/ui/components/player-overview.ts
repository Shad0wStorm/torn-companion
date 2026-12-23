import { playerData } from "../../core/player/player-data";
import { bindPlayerState } from "./player-state-binding";
import { createResourceBar } from "./resource-bar";
import { calculateChain } from "../../modules/calculators/chain-calculator";
import { formatNumber } from "../../utils/formatters";
import { requireElement } from "../../utils/dom";
import type { PlayerDataState } from "../../types/player-state";
import { disposeComponent } from "./component-lifecycle";
import { createCachedDataIndicator } from "./cached-data-indicator";

export function createPlayerOverview(): HTMLElement {
    const container =
        document.createElement("section");

    container.className = "tc-player-overview";

    container.innerHTML = `
        <div class="tc-overview-header">
            <h3>Player Overview</h3>

            <button
                type="button"
                class="tc-overview-refresh"
                data-action="refresh-overview"
                aria-label="Refresh player data"
                title="Refresh player data"
            >
                ↻
            </button>
        </div>

        <div
            data-overview-status
            aria-live="polite"
        ></div>

        <div data-overview-resources></div>

        <div
            class="tc-overview-chain"
            data-overview-chain
            hidden
        >
            <h4>Faction chain</h4>

            <div
                class="tc-overview-chain-value"
                data-overview-chain-value
            ></div>

            <progress
                data-overview-chain-progress
                aria-label="Progress to next chain milestone"
                max="100"
                value="0"
            ></progress>

            <small data-overview-chain-milestone></small>
        </div>

        <p
            class="tc-last-updated"
            data-overview-updated
        ></p>
    `;

    const status =
        requireElement<HTMLElement>(
            container,
            "[data-overview-status]"
        );

    const resources =
        requireElement<HTMLElement>(
            container,
            "[data-overview-resources]"
        );

    const chainContainer =
        requireElement<HTMLElement>(
            container,
            "[data-overview-chain]"
        );

    const chainValue =
        requireElement<HTMLElement>(
            container,
            "[data-overview-chain-value]"
        );

    const chainProgress =
        requireElement<HTMLProgressElement>(
            container,
            "[data-overview-chain-progress]"
        );

    const chainMilestone =
        requireElement<HTMLElement>(
            container,
            "[data-overview-chain-milestone]"
        );

    const updated =
        requireElement<HTMLElement>(
            container,
            "[data-overview-updated]"
        );

    const refreshButton =
        requireElement<HTMLButtonElement>(
            container,
            '[data-action="refresh-overview"]'
        );

    function renderState(
        state: PlayerDataState
    ): void {
        if (
            state.status === "loading" &&
            (state.bars || state.chain) &&
            resources.childElementCount > 0
        ) {
            refreshButton.disabled = true;
            refreshButton.textContent = "...";

            status.textContent = "Updating player information...";
            status.className = "tc-warning";

            return;
        }
        disposeComponent(resources);
        resources.replaceChildren();

        chainContainer.hidden = true;
        chainValue.textContent = "";
        chainMilestone.textContent = "";
        chainProgress.value = 0;
        chainProgress.hidden = true;

        updated.textContent = "";

        status.className = "";

        refreshButton.disabled =
            state.status === "loading";

        refreshButton.textContent =
            state.status === "loading"
                ? "..."
                : "↻";

        if (state.status === "idle") {
            status.textContent =
                "Refresh to load your player information.";

            return;
        }

        if (
            state.status === "loading" &&
            !state.bars &&
            !state.chain
        ) {
            status.textContent =
                "Retrieving player information...";

            status.className = "tc-warning";

            return;
        }

        if (
            state.status === "error" &&
            !state.bars &&
            !state.chain
        ) {
            status.textContent =
                state.error ??
                "Player information unavailable.";

            status.className = "tc-negative";

            return;
        }

        if (state.bars) {
            const { bars, fetchedAt } = state.bars;

            resources.replaceChildren(
                createResourceBar(
                    "Energy",
                    bars.energy,
                    "energy",
                    fetchedAt,
                    true
                ),

                createResourceBar(
                    "Nerve",
                    bars.nerve,
                    "nerve",
                    fetchedAt,
                    true
                ),

                createResourceBar(
                    "Happy",
                    bars.happy,
                    "happy",
                    fetchedAt,
                    true
                ),

                createResourceBar(
                    "Life",
                    bars.life,
                    "life",
                    fetchedAt,
                    true
                )
            );
        }

        if (state.origin === "cache") {
            resources.prepend(createCachedDataIndicator(state));
        }

        if (state.chain) {
            const { chain } = state.chain;

            chainContainer.hidden = false;

            chainValue.textContent =
                `${formatNumber(chain.current)} / ${formatNumber(chain.maximum)
                }`;

            if (chain.current === 0) {
                chainMilestone.textContent =
                    "No current chain hits.";
            } else if (chain.current > 100_000) {
                chainMilestone.textContent =
                    "Milestone calculation unavailable.";
            } else {
                const result =
                    calculateChain(chain.current);

                chainProgress.hidden = false;

                chainProgress.value =
                    result.progress;

                chainMilestone.textContent =
                    result.isComplete
                        ? "Maximum chain reached."
                        : `${formatNumber(
                            result.hitsRemaining
                        )} hits until next milestone`;
            }
        }

        if (state.status === "loading") {
            status.textContent =
                "Updating player information...";

            status.className = "tc-warning";

            refreshButton.textContent = "...";
        } else if (
            state.status === "partial" ||
            state.status === "error"
        ) {
            status.textContent =
                `${state.error ?? "Refresh incomplete."} ` +
                "Displayed information may be out of date.";

            status.className = "tc-warning";
        } else {
            status.textContent =
                state.origin === "cache"
                    ? "Showing cached player information."
                    : "Player information retrieved.";

            status.className =
                state.origin === "cache"
                    ? "tc-warning"
                    : "tc-positive";
        }

        const timestamps = [
            state.bars?.fetchedAt,
            state.chain?.fetchedAt
        ].filter(
            (value): value is number =>
                typeof value === "number"
        );

        if (timestamps.length > 0) {
            const fetchedAt =
                Math.min(...timestamps);

            updated.textContent =
                `Last updated: ${new Date(fetchedAt)
                    .toLocaleTimeString()
                }`;
        }
    }

    refreshButton.addEventListener(
        "click",
        () => {
            void playerData.refresh({
                forceRefresh: true
            });
        }
    );

    bindPlayerState(
        container,
        renderState
    );

    return container;
}