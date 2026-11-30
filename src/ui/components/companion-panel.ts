import {
    calculateChain
} from "../../modules/calculators/chain-calculator";

const PANEL_ID = "torn-companion-panel";

export function createCompanionPanel(): void {
    if (document.getElementById(PANEL_ID)) {
        return;
    }

    const panel = document.createElement("aside");

    panel.id = PANEL_ID;
    panel.setAttribute("aria-label", "Torn Companion");

    Object.assign(panel.style, {
        position: "fixed",
        bottom: "20px",
        right: "20px",
        width: "300px",
        maxWidth: "calc(100vw - 40px)",
        maxHeight: "calc(100vh - 40px)",
        overflowY: "auto",
        boxSizing: "border-box",
        backgroundColor: "#1e293b",
        color: "#ffffff",
        padding: "16px",
        borderRadius: "10px",
        boxShadow: "0 4px 20px rgba(0,0,0,0.4)",
        zIndex: "99999",
        fontFamily: "Arial, sans-serif",
        fontSize: "14px",
        lineHeight: "1.5"
    });

    panel.innerHTML = `
        <div style="
            display:flex;
            justify-content:space-between;
            align-items:center;
            gap:12px;
        ">
            <strong>TORN COMPANION</strong>
            <button type="button"
                data-action="toggle"
                aria-expanded="true"
                aria-controls="tc-panel-content">
                Minimise
            </button>
        </div>

        <div id="tc-panel-content">
            <hr style="margin:12px 0;opacity:0.3;">

            <h3 style="color:#ffffff;">
                Chain Calculator
            </h3>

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
                style="
                    width:100%;
                    box-sizing:border-box;
                    padding:8px;
                    margin:8px 0;
                    font-size:16px;
                    color:#ffffff;
                    background:#0f172a;
                    border:1px solid #64748b;
                    border-radius:5px;
                "
            >

            <div data-result
                aria-live="polite">
            </div>

            <small>
                Manual calculation. Check your faction's
                unlocked chain limit.
            </small>
        </div>
    `;

    const input = panel.querySelector<HTMLInputElement>(
        "#tc-chain-input"
    )!;

    const result = panel.querySelector<HTMLDivElement>(
        "[data-result]"
    )!;

    const toggle = panel.querySelector<HTMLButtonElement>(
        '[data-action="toggle"]'
    )!;

    const content = panel.querySelector<HTMLDivElement>(
        "#tc-panel-content"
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
                        ${chain.nextMilestone?.toLocaleString()}
                    </strong>
                </p>
                <p>
                    Hits remaining:
                    <strong>
                        ${chain.hitsRemaining.toLocaleString()}
                    </strong>
                </p>
                <p>
                    Bonus respect:
                    <strong style="color:#86efac;">
                        ${chain.bonusRespect.toLocaleString()}
                    </strong>
                </p>
                <div style="
                    background:#475569;
                    height:8px;
                    border-radius:4px;
                    overflow:hidden;
                    margin:12px 0;
                ">
                    <div style="
                        background:#f59e0b;
                        width:${chain.progress}%;
                        height:100%;
                    "></div>
                </div>
            `;
        } catch {
            result.textContent =
                "Enter a valid chain count.";
        }
    }

    input.addEventListener("input", updateResult);

    toggle.addEventListener("click", () => {
        content.hidden = !content.hidden;

        toggle.textContent = content.hidden
            ? "Expand"
            : "Minimise";

        toggle.setAttribute(
            "aria-expanded",
            String(!content.hidden)
        );
    });

    updateResult();

    document.body.appendChild(panel);
}

export function removeCompanionPanel(): void {
    document.getElementById(PANEL_ID)?.remove();
}