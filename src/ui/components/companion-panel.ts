import { getTools, getToolById } from "../../core/tool-registry";
import { injectCompanionStyles, removeCompanionStyles } from "../styles/companion-styles";
import { getPanelSettings, savePanelSettings } from "../../core/storage/settings";
import { ToolViewCache } from "../../core/tool-view-cache";
import { apiKeyService } from "../../core/api/credentials";
import { createPlayerOverview } from "./player-overview";
import { disposeComponent } from "./component-lifecycle";

const PANEL_ID = "torn-companion-panel";

let cleanupPanel: (() => void) | null = null;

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

    const toolViews = new ToolViewCache();
    const playerOverview = createPlayerOverview();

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
        content.appendChild(playerOverview);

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

        const view = toolViews.get(tool);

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

    const unsubscribeCredentials =
        apiKeyService.subscribe(() => {
            const activeToolId = settings.activeTool;

            const activeTool = activeToolId
                ? getToolById(activeToolId)
                : undefined;

            toolViews.invalidateCredentialViews();

            if (
                activeToolId &&
                activeTool?.requiresCredentials
            ) {
                showTool(activeToolId);
            }
        });

    cleanupPanel = () => {
        unsubscribeCredentials();
        toolViews.clear();
        disposeComponent(playerOverview);
        playerOverview.remove();
    };

    document.body.appendChild(panel);

    if (settings.activeTool) {
        showTool(settings.activeTool);
    } else {
        showHome();
    }

    updatePanelVisibility();
}

export function removeCompanionPanel(): void {
    cleanupPanel?.();
    cleanupPanel = null;
    document.getElementById(PANEL_ID)?.remove();

    removeCompanionStyles();
}