import { getModules, getTools, getToolById } from "../../core/tool-registry";
import { injectCompanionStyles, removeCompanionStyles } from "../styles/companion-styles";
import { getPanelSettings, savePanelSettings } from "../../core/storage/settings";
import { ToolViewCache } from "../../core/tool-view-cache";
import { apiKeyService } from "../../core/api/credentials";
import { disposeComponent } from "./component-lifecycle";
import { createApiConnectionIndicator } from "./api-connection-indicator";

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
            <strong data-panel-title>TORN COMPANION</strong>

            <button
                type="button"
                data-action="toggle"
                aria-expanded="true"
                aria-controls="tc-panel-content"
                aria-label="Minimise Torn Companion"
            >
                -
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

    const panelTitle = panel.querySelector<HTMLElement>(
        "[data-panel-title]"
    )!;

    const toolViews = new ToolViewCache();
    const homeViews = getModules().flatMap(module =>
        module.renderHome ? [module.renderHome()] : []
    );

    const connectionIndicator = createApiConnectionIndicator();

    content.before(connectionIndicator);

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
        content.append(...homeViews);

        const heading = document.createElement("h3");
        heading.textContent = "Quick Tools";
        heading.className = "tc-tools-heading";

        const toolGrid = document.createElement("div");

        toolGrid.className = "tc-tool-grid";

        content.append(heading, toolGrid);

        for (const tool of getTools()) {
            const button = document.createElement("button");

            button.type = "button";
            button.className = "tc-tool-card";
            button.title = tool.description;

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

            toolGrid.appendChild(button);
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
        const minimised = settings.minimised;

        content.hidden = minimised;

        panel.classList.toggle(
            "tc-minimised",
            minimised
        );

        panelTitle.textContent = minimised ? "COMPANION" : "TORN COMPANION";

        toggle.textContent = minimised ? "^" : "-";

        const action = minimised ? "Expand Torn Companion" : "Minimise Torn Companion";

        toggle.title = action;

        toggle.setAttribute(
            "aria-label",
            action
        );
        toggle.setAttribute(
            "aria-expanded",
            String(!minimised)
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
        
        for (const view of homeViews) {
            disposeComponent(view);
            view.remove();
        }

        disposeComponent(connectionIndicator);
        connectionIndicator.remove();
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