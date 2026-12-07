import type { CompanionTool } from "../../types/tools";
import {
    calculateChain
} from "../../modules/calculators/chain-calculator";
import {
    formatNumber,
    formatPercentage
} from "../../utils/formatters";
import {
    bindPersistentInputs
} from "../components/persistent-inputs";
import { createLiveChain } from "../components/live-chain";

export const chainTool: CompanionTool = {
    id: "chain-calculator",
    name: "Chain Calculator",
    description: "Calculate your next chain milestone.",
    icon: "⚔️",
    category: "calculator",
    requiresCredentials: true,

    render(): HTMLElement {
        const container = document.createElement("div");

        container.innerHTML = `
            <h3>Chain Calculator</h3>

            <label for="tc-chain-input">
                Current chain count
            </label>

            <input
                id="tc-chain-input"
                type="number"
                min="0"
                max="100000"
                step="1"
                value="0"
            >

            <div data-result aria-live="polite"></div>

            <small>
                Check your faction's unlocked chain limit.
            </small>
        `;

        const input = container.querySelector<HTMLInputElement>(
            "#tc-chain-input"
        )!;

        const result = container.querySelector<HTMLDivElement>(
            "[data-result]"
        )!;

        function updateResult(): void {
            try {
                const chain = calculateChain(
                    input.valueAsNumber
                );
                

                if (chain.isComplete) {
                    result.textContent =
                        "Maximum chain milestone reached!";
                    return;
                }

                result.innerHTML = `
                    <p>
                        Next milestone:
                        <strong>
                            ${formatNumber(chain.nextMilestone!)}
                        </strong>
                    </p>

                    <p>
                        Hits remaining:
                        <strong>
                            ${formatNumber(chain.hitsRemaining)}
                        </strong>
                    </p>

                    <p>
                        Progress:
                        <strong>
                            ${formatPercentage(chain.progress)}
                        </strong>
                    </p>

                    <progress
                        aria-label="Progress to next milestone"
                        value="${chain.progress}"
                        max="100"
                    ></progress>
                `;
            } catch (error) {
                console.error("[Chain Tool] Calculation failed:", error);

                result.textContent =
                    "Enter a valid chain count.";
            }
        }

        bindPersistentInputs(
            container,
            "chain-calculator"
        );

        input.addEventListener("input", updateResult);

        updateResult();

        const liveChain = createLiveChain(current => {
            input.value = String(current);

            input.dispatchEvent(
                new Event("input", {
                    bubbles: true
                })
            );
        });


        container.prepend(liveChain);
        
        return container;
    }
};