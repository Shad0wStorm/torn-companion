import { tornApi } from "../../core/api/api";
import { ApiError } from "../../core/api/api-error";
import { apiKeyService } from "../../core/api/credentials";
import { formatNumber } from "../../utils/formatters";
import type { PlayerChainSnapshot } from "../../types/torn-api";

export function createLiveChain(
    onUseChain: (currentChain: number) => void
): HTMLElement {
    const container = 
        document.createElement("section");

    container.className = "tc-live-chain";

    container.innerHTML = `
        <h4>Live faction chain</h4>

        <div 
        data-chain=status
        aria-live="polite"
        >
            Live chain has not been loaded.
        </div>

        <div
            class="tc-live-chain-value"
            data-chain-value
        ></div>

        <small data-chain-updated></small>

        <button
            type="button"
            class="tc-full-width"
            data-action="refresh-chain"
        >
            Refresh live chain
        </button>

        <button
            type="button"
            class="tc-full-width"
            data-action="use-chain"
            disabled
        >
            Use live chain in calculator
        </button>
    `;
    
    const status = 
        container.querySelector<HTMLDivElement>(
            "[data-chain-status]"
        )!;

    const value = 
        container.querySelector<HTMLDivElement>(
            "[data-chain-value]"
        )!;
        const updated =
        container.querySelector<HTMLElement>(
            "[data-chain-updated]"
        )!;

    const refreshButton =
        container.querySelector<HTMLButtonElement>(
            '[data-action="refresh-chain"]'
        )!;

    const useButton =
        container.querySelector<HTMLButtonElement>(
            '[data-action="use-chain"]'
        )!;

    let snapshot: PlayerChainSnapshot | null = null;
    let snapshotKey: string | null = null;
    let isLoading = false;

    function clearSnapshot(): void {
        snapshot = null;
        snapshotKey = null;

        value.textContent = "";
        updated.textContent = "";

        useButton.disabled = true;
    }

    async function refreshChain(): Promise<void> {
        if (isLoading) {
            return;
        }

        isLoading = true;

        clearSnapshot();

        refreshButton.disabled = true;
        refreshButton.textContent = "Loading...";

        status.textContent =
            "Retrieving live chain...";

        status.className = "tc-warning";

        try {
            const requestKey =
                apiKeyService.getKey();

            const result =
                await tornApi.getPlayerChain();

            if (
                !requestKey ||
                requestKey !== apiKeyService.getKey()
            ) {
                throw new ApiError(
                    "Credentials changed. Refresh again."
                );
            }

            snapshot = result;
            snapshotKey = requestKey;

            const { chain, fetchedAt } = result;

            value.textContent =
                `${formatNumber(chain.current)} / ` +
                `${formatNumber(chain.maximum)}`;

            status.textContent =
                chain.current > 0
                    ? "Live chain retrieved."
                    : "No current chain hits.";

            status.className = "tc-positive";

            updated.textContent =
                `Last updated: ${
                    new Date(fetchedAt)
                        .toLocaleTimeString()
                }`;

            useButton.disabled =
                chain.current > 100000;

        } catch (error) {
            clearSnapshot();

            status.textContent =
                error instanceof ApiError
                    ? error.message
                    : "Unable to retrieve live chain.";

            status.className = "tc-negative";

        } finally {
            isLoading = false;

            refreshButton.disabled = false;

            refreshButton.textContent =
                "Refresh live chain";
        }
    }

    refreshButton.addEventListener(
        "click",
        () => {
            void refreshChain();
        }
    );

    useButton.addEventListener("click", () => {
        if (!snapshot || isLoading) {
            return;
        }

        try {
            if (
                snapshotKey !== apiKeyService.getKey()
            ) {
                throw new ApiError(
                    "Credentials changed. Refresh again."
                );
            }

            onUseChain(snapshot.chain.current);

        } catch {
            clearSnapshot();

            status.textContent =
                "Live chain unavailable. Refresh again.";

            status.className = "tc-negative";
        }
    });

    return container;
}