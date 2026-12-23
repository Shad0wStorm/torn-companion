import type { CompanionTool } from "../../types/tools";
import type { PlayerDataState } from "../../types/player-state";
import { playerData } from "../../core/player/player-data";
import { createResourceBar } from "../components/resource-bar";
import { bindPlayerState } from "../components/player-state-binding";
import { requireElement } from "../../utils/dom";
import { disposeComponent } from "../components/component-lifecycle";
import { createCachedDataIndicator } from "../components/cached-data-indicator";

export const playerDashboardTool: CompanionTool = {
    id: "player-dashboard",

    name: "Player Dashboard",

    description: "View your live player resources.",

    icon: "📊",

    category: "tracker",

    requiresCredentials: true,

    render(): HTMLElement {
        const container =
            document.createElement("div");

        container.innerHTML = `
            <h3>Player Dashboard</h3>

            <p>View your current player resources.</p>

            <div
                data-dashboard-status
                aria-live="polite"
            ></div>

            <div data-player-resources></div>

            <p
                class="tc-last-updated"
                data-last-updated
            ></p>

            <button
                class="tc-full-width"
                data-action="refresh-player"
            >
                Refresh player data
            </button>

            <small>
                Player information is retrieved
                from the official Torn API.
            </small>
        `;

        const status =
            requireElement<HTMLDivElement>(
                container,
                "[data-dashboard-status]"
            );

        const resources =
            requireElement<HTMLDivElement>(
                container,
                "[data-player-resources]"
            );

        const lastUpdated =
            requireElement<HTMLParagraphElement>(
                container,
                "[data-last-updated]"
            );

        const refreshButton =
            requireElement<HTMLButtonElement>(
                container,
                '[data-action="refresh-player"]'
            );

        function renderState(
            state: PlayerDataState
        ): void {
            if (
                state.status === "loading" &&
                state.bars &&
                resources.childElementCount > 0
            ) {
                refreshButton.disabled = true;
                refreshButton.textContent = "Updating...";

                status.textContent =
                    "Updating player data...";

                status.className = "tc-warning";

                return;
            }
            disposeComponent(resources);

            resources.replaceChildren();

            lastUpdated.textContent = "";

            status.className = "";

            refreshButton.disabled =
                state.status === "loading";

            refreshButton.textContent =
                state.status === "loading"
                    ? "Loading..."
                    : "Refresh player data";

            if (state.status === "idle") {
                status.textContent =
                    "Player data has not been loaded.";

                return;
            }

            if (
                state.status === "loading" &&
                !state.bars
            ) {
                status.textContent =
                    "Retrieving player data...";

                status.className = "tc-warning";

                return;
            }

            if (!state.bars) {
                status.textContent =
                    state.error ??
                    "Player resources unavailable.";

                status.className = "tc-negative";

                return;
            }

            const { bars, fetchedAt } =
                state.bars;

            resources.replaceChildren(
                createResourceBar(
                    "Energy",
                    bars.energy,
                    "energy",
                    fetchedAt
                ),

                createResourceBar(
                    "Nerve",
                    bars.nerve,
                    "nerve",
                    fetchedAt
                ),

                createResourceBar(
                    "Happy",
                    bars.happy,
                    "happy",
                    fetchedAt
                ),

                createResourceBar(
                    "Life",
                    bars.life,
                    "life",
                    fetchedAt
                )
            );

            if (state.origin === "cache") {
                resources.prepend(
                    createCachedDataIndicator(state)
                );
            }

            if (state.status === "loading") {
                status.textContent =
                    "Updating player data...";

                status.className = "tc-warning";

                refreshButton.textContent = "Updating...";
            } else if (
                state.status === "error" ||
                state.status === "partial"
            ) {
                status.textContent =
                    `${state.error ?? "Refresh incomplete."} ` +
                    "Displayed information may be out of date.";

                status.className = "tc-warning";
            } else {
                status.textContent =
                    state.origin === "cache"
                        ? "Showing cached player data."
                        : "Player data retrieved successfully.";

                status.className =
                    state.origin === "cache"
                        ? "tc-warning"
                        : "tc-positive";
            }

            lastUpdated.textContent =
                `Last updated: ${new Date(fetchedAt)
                    .toLocaleTimeString()
                }`;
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
};