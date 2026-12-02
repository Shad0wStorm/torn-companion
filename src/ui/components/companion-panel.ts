import {
    getTools,
    getToolById
} from "../../core/tool-registry";

import {
    injectCompanionStyles,
    removeCompanionStyles
} from "../styles/companion-styles";

import {
    getPanelSettings,
    savePanelSettings
} from "../../core/storage/settings";

const PANEL_ID = "torn-companion-panel";

export function createCompanionPanel(): void {
    if (document.getElementById(PANEL_ID)) {
        return;
    }

    injectCompanionStyles();

    const panel = document.createElement("aside");

    panel.id = PANEL_ID;
    panel.setAttribute("aria-label", "Torn Companion");

    panel.innerHTML = `
        <div class="tc-header">
            <strong>TORN COMPANION</strong>

            <button
                type="button"
                data-action="toggle"
                aria-expanded="true"
                aria-controls="tc-panel-content"
            >
                Minimise
            </button>
        </div>

        <div
            id="tc-panel-content"
            class="tc-content"
        ></div>

    `;

    const content = panel.querySelector<HTMLDivElement>(
        "#tc-panel-content"
    )!;

    const toggle = panel.querySelector<HTMLButtonElement>(
        `[data-action="toggle"]`
    )!;

    const toolViews = new Map<string, HTMLElement>();

    const settings = getPanelSettings();

    function createFooter(): HTMLElement {
        const footer = document.createElement("div");

        footer.className = "tc-footer";
        footer.textContent =
            "Torn Companion · Development preview";

        return footer;
    }

    function showHome(): void {
        settings.activeTool = null;

        savePanelSettings(settings);

        content.replaceChildren();

        const heading = document.createElement("h3");
        heading.textContent = "Quick Tools";

        const description = document.createElement("p");
        description.textContent =
            "Choose a tool to get started.";

        content.append(heading, description);

        for (const tool of getTools()) {
            const button = document.createElement("button");

            button.type = "button";
            button.className = "tc-tool-card";

            const icon = document.createElement("span");

            icon.className = "tc-tool-icon";
            icon.textContent = tool.icon;
            icon.setAttribute("aria-hidden", "true");

            const details = document.createElement("span");

            details.className = "tc-tool-details";

            const name = document.createElement("strong");
            name.textContent = tool.name;

            const description = document.createElement("small");
            description.textContent = tool.description;

            details.append(name, description);
            button.append(icon, details);

            button.addEventListener("click", () => {
                showTool(tool.id);
            });

            content.appendChild(button);
        }

        content.appendChild(createFooter());
    }

    function showTool(id: string): void {
        const tool = getToolById(id);

        if (!tool) {
            showHome();
            return;
        }

        settings.activeTool = id;
        savePanelSettings(settings);

        content.replaceChildren();

        const backButton = document.createElement("button");

        backButton.type = "button";
        backButton.textContent = "← All tools";

        backButton.addEventListener("click", showHome);

        let view = toolViews.get(id);

        if (!view) {
            view = tool.render();
            toolViews.set(id, view);
        }

        content.append(
            backButton,
            view,
            createFooter()
        );

    }

    function updatePanelVisibility(): void {
        content.hidden = settings.minimised;

        toggle.textContent = settings.minimised
            ? "Expand"
            : "Minimise";
        
        toggle.setAttribute(
            "aria-expanded",
            String(!settings.minimised)
        );
    }

    toggle.addEventListener("click", () => {
        settings.minimised = !settings.minimised;

        updatePanelVisibility();

        savePanelSettings(settings);
    });

    document.body.appendChild(panel);

    if (settings.activeTool) {
        showTool(settings.activeTool);
    } else {
        showHome();
    }

    updatePanelVisibility();
}

export function removeCompanionPanel(): void {
    document.getElementById(PANEL_ID)?.remove();

    removeCompanionStyles();
}