import type { CompanionTool } from "../../types/tools";
import { calculateTravelProfit } from "../../modules/calculators/travel-calculator";
import { formatCurrency, formatPercentage } from "../../utils/formatters";
import { bindPersistentInputs } from "../components/persistent-inputs";

export const travelTool: CompanionTool = {
    id: "travel-calculator",
    name: "Travel Profit Calculator",
    description: "Estimate earnings from travelling.",
    icon: "✈️",
    category: "calculator",

    render(): HTMLElement {
        const container = document.createElement("div");

        container.innerHTML = `
            <h3> Travel Profit Calculator</h3>

            <label for="tc-purchase-price">
                Purchase price per item ($)
            </label>
            <input
                id="tc-purchase-price"
                type="number"
                min="0"
                value="10000"
            >

            <label for="tc-selling-price">
                Selling price per item ($)
            </label>
            <input
                id="tc-selling-price"
                type="number"
                min="0"
                value="45000"
            >

            <label for="tc-quantity">
                Quantity
            </label>
            <input
                id="tc-quantity"
                type="number"
                min="1"
                step="1"
                value="29"
            >

            <label for="tc-travel-minutes">
                Round-trip duration (minutes)
            </label>
            <input
                id="tc-travel-minutes"
                type="number"
                min="1"
                value="180"
            >

            <div data-result aria-live="polite"></div>

            <small>
                Estimated gross profit.
                Excludes travel costs and selling fees.
            </small>
        `;

        function getValue(id: string): number {
            return container.querySelector<HTMLInputElement>(
                `#${id}`
            )!.valueAsNumber;
        }

        const result = container.querySelector<HTMLDivElement>(
            "[data-result]"
        )!;

        function updateResult(): void {
            try {
                const travel = calculateTravelProfit({
                    purchasePrice: getValue("tc-purchase-price"),
                    sellingPrice: getValue("tc-selling-price"),
                    quantity: getValue("tc-quantity"),
                    travelMinutes: getValue("tc-travel-minutes")
                });

                const profitClass = travel.profit >= 0
                    ? "tc-positive"
                    : "tc-negative";

                result.innerHTML = `
                    <div class="tc-result-highlight">
                        <small>Estimated gross profit</small>

                        <strong class="${profitClass}">
                            ${formatCurrency(travel.profit)}
                        </strong>
                    </div>

                    <p>
                        Investment:
                        <strong>
                            ${formatCurrency(travel.investment)}
                        </strong>
                    </p>

                    <p>
                        Revenue:
                        <strong>
                            ${formatCurrency(travel.revenue)}
                        </strong>
                    </p>

                    <p>
                        Profit per item:
                        <strong>
                            ${formatCurrency(travel.profitPerItem)}
                        </strong>
                    </p>

                    <p>
                        Profit per hour:
                        <strong>
                            ${formatCurrency(travel.profitPerHour)}
                        </strong>
                    </p>

                    <p>
                        ROI:
                        <strong>
                            ${travel.returnOnInvestment === null
                                ? "N/A"
                                : formatPercentage(
                                    travel.returnOnInvestment
                                )}
                        </strong>
                    </p>
                `;
            } catch {
                result.textContent =
                    "Enter valid prices, quantity and duration.";
            }
        }

        bindPersistentInputs(
            container,
            "travel-calculator"
        );
        
        container.querySelectorAll("input").forEach(input => {
            input.addEventListener("input", updateResult);
        });

        updateResult();

        return container;
    }
};