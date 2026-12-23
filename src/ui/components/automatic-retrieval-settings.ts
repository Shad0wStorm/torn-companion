import { automaticRetrieval, enableAutomaticRetrieval } from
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
    Automatic updates run approximately every
    30 seconds while Torn is visible.
    Updates may pause when the API is unavailable
    or request limits are reached.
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
        async () => {
            const enabled = checkbox.checked;

            checkbox.disabled = true;

            const saved = enabled
                ? await enableAutomaticRetrieval()
                : automaticRetrieval.revoke();

            updateState();

            if (!saved) {
                status.textContent =
                    "Unable to save retrieval preference.";

                status.className = "tc-negative";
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