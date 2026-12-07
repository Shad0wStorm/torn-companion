import { automaticRetrieval } from
    "../../core/api/automatic-retrieval";

import { apiKeyService } from
    "../../core/api/credentials";

import { registerComponentCleanup } from
    "./component-lifecycle";

import { requireElement } from
    "../../utils/dom";

export function createAutomaticRetrievalSettings():
    HTMLElement {
    const container =
        document.createElement("section");

    container.className =
        "tc-automatic-settings";

    container.innerHTML = `
        <h4>Automatic player updates</h4>

        <label class="tc-checkbox-label">
            <input
                type="checkbox"
                data-automatic-enabled
            />

            <span>
                Enable automatic player updates
            </span>
        </label>

        <p class="tc-settings-description">
            Allow Torn Companion to retrieve your
            player resources and faction chain
            when Torn opens and periodically
            while the page is visible.
        </p>

        <small>
            Planned refresh interval: 30 seconds.
            Automatic retrieval is not yet active
            in this development version.
        </small>

        <p
            data-automatic-status
            aria-live="polite"
        ></p>
    `;

    const checkbox =
        requireElement<HTMLInputElement>(
            container,
            "[data-automatic-enabled]"
        );

    const status =
        requireElement<HTMLElement>(
            container,
            "[data-automatic-status]"
        );

    function updateState(): void {
        let hasCredentials = false;

        try {
            hasCredentials =
                apiKeyService.hasKey();
        } catch {
            hasCredentials = false;
        }

        checkbox.disabled =
            !hasCredentials;

        checkbox.checked =
            automaticRetrieval.isEnabled();

        if (!hasCredentials) {
            status.textContent =
                "Configure an API key first.";

            status.className = "tc-warning";

            return;
        }

        status.textContent =
            checkbox.checked
                ? "Automatic retrieval preference enabled."
                : "Manual retrieval only.";

        status.className =
            checkbox.checked
                ? "tc-positive"
                : "";
    }

    checkbox.addEventListener(
        "change",
        () => {
            const saved =
                automaticRetrieval.setEnabled(
                    checkbox.checked
                );

            updateState();

            if (!saved) {
                status.textContent =
                    "Unable to save retrieval preference.";

                status.className =
                    "tc-negative";
            }
        }
    );

    const unsubscribe =
        automaticRetrieval.subscribe(
            updateState
        );

    registerComponentCleanup(
        container,
        unsubscribe
    );

    updateState();

    return container;
}