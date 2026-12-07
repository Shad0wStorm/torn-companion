import { CompanionTool } from "../../types/tools";
import { tornApi } from "../../core/api/api";
import { ApiError } from "../../core/api/api-error";
import { createResourceBar } from "../components/resource-bar";

export const playerDashboartdTool: CompanionTool = {
    id: "player-dashboard",
    name: "Player Dashboard",
    description: "View your live player resources.",
    icon: "📊",
    category: "tracker",
    requiresCredentials: true,

    render: () => {
        const container =
            document.createElement("div");

        container.innerHTML = `
            <h3>Player Dashboard</h3>
            <p>
                View your current torn resources.
            </p>

            <div
                data-dashboard-status
                aria-live="polite"
                >
                Player data has not been loaded.
            </div>

            <div data-player-resources></div>

            <p
                class="tc-last-updated"
                data-last-updated
            ></p>

            <button
                type="button"
                class="tc-full-width"
                data-action="refresh-player"
                >
                Refresh player data
            </button>

            <small>
                Data is refreshed manually using
                the official Torn API.
            </small>
        `;

        const status = 
            container.querySelector<HTMLDivElement>(
                "[data-dashboard-status]"
            )!;
        
        const resources = 
            container.querySelector<HTMLDivElement>(
                "[data-player-resources]"
            )!;

        const lastUpdated = 
            container.querySelector<HTMLParagraphElement>(
                "[data-last-updated]"
            )!;

        const refreshButton = 
            container.querySelector<HTMLButtonElement>(
                '[data-action="refresh-player"]'
            )!;

        let isLoading = false;

        async function refreshPlayer(): Promise<void> {
            if (isLoading) {
                return;
            }

            isLoading = true;

            refreshButton.disabled = true;
            refreshButton.textContent = "Loading...";

            status.textContent = "Retreiving player data...";

            status.className = "tc-warning";

            resources.replaceChildren();
            lastUpdated.textContent = "";

            try {
                const snapshot = await tornApi.getPlayerBars();

                const { bars, fetchedAt } =  snapshot;

                resources.replaceChildren(
                    createResourceBar(
                        "Energy",
                        bars.energy,
                        "energy"
                    ),

                    createResourceBar(
                        "Nerve",
                        bars.nerve,
                        "nerve"
                    ),

                    createResourceBar(
                        "Happy",
                        bars.happy,
                        "happy"
                    ),

                    createResourceBar(
                        "Life",
                        bars.life,
                        "life"
                    )
                );

                status.textContent = "Player data retreived successfully.";

                status.className = "tc.positive";

                lastUpdated.textContent = `Last updated: ${
                    new Date(fetchedAt).toLocaleTimeString()
                }`;
            } catch (error) {
                status.textContent = error instanceof ApiError
                    ? error.message
                    : "Unable to retreive player data.";

                status.className = "tc-negative";
            } finally {
                isLoading = false;

                refreshButton.disabled = false;

                refreshButton.textContent = "Refresh player data";
            }
        }

        refreshButton.addEventListener(
            "click",
            () => {
                void refreshPlayer();
            }
        );

        return container;
    }
}