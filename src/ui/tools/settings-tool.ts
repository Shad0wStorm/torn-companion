import type {
    CompanionTool
} from "../../types/tools";

import {
    apiKeyService
} from "../../core/api/credentials";

export const settingsTool: CompanionTool = {
    id: "settings",
    name: "Settings",
    description: "Manage your API connection.",
    icon: "⚙️",
    category: "settings",

    render(): HTMLElement {
        const container = document.createElement("div");

        container.innerHTML = `
            <h3>Settings</h3>

            <h3>Torn API Connection</h3>

            <div
                data-status
                aria-live="polite"
            ></div>

            <label for="tc-api-key">
                API key
            </label>

            <input
                id="tc-api-key"
                type="password"
                maxlength="16"
                autocomplete="off"
                spellcheck="false"
                placeholder="Enter API key"
            >

            <button
                type="button"
                class="tc-full-width"
                data-action="save-key"
            >
                Save API key
            </button>

            <button
                type="button"
                class="tc-full-width"
                data-action="remove-key"
            >
                Remove API key
            </button>

            <p data-message aria-live="polite"></p>

            <hr>

            <h3>Privacy and Data Usage</h3>

            <p>
                API credentials are stored locally
                in userscript storage.
            </p>

            <p>
                Torn Companion is intended to use the
                official Torn API for read-only
                gameplay information.
            </p>

            <p>
                No API data is shared with
                third-party services.
            </p>

            <p>
                Only the minimum required API
                permissions should be granted.
            </p>

            <small>
                API connectivity is not yet implemented.
            </small>
        `;

        const input =
            container.querySelector<HTMLInputElement>(
                "#tc-api-key"
            )!;

        const status =
            container.querySelector<HTMLDivElement>(
                "[data-status]"
            )!;

        const message =
            container.querySelector<HTMLParagraphElement>(
                "[data-message]"
            )!;

        const saveButton =
            container.querySelector<HTMLButtonElement>(
                '[data-action="save-key"]'
            )!;

        const removeButton =
            container.querySelector<HTMLButtonElement>(
                '[data-action="remove-key"]'
            )!;

        function updateStatus(): void {
            try {
                const hasKey = apiKeyService.hasKey();

                status.textContent = hasKey
                    ? "API key saved – not verified"
                    : "API key not configured";

                status.className = hasKey
                    ? "tc-warning"
                    : "";

                removeButton.disabled = !hasKey;
            } catch {
                status.textContent =
                    "Credential storage unavailable.";

                saveButton.disabled = true;
                removeButton.disabled = true;
            }
        }

        saveButton.addEventListener("click", () => {
            const saved = apiKeyService.saveKey(
                input.value
            );

            input.value = "";

            message.textContent = saved
                ? "API key saved successfully."
                : "Unable to save. Check the key format and storage permissions.";

            message.className = saved
                ? "tc-positive"
                : "tc-negative";

            updateStatus();
        });

        removeButton.addEventListener("click", () => {
            const removed = apiKeyService.removeKey();

            input.value = "";

            message.textContent = removed
                ? "API key removed."
                : "Unable to remove API key.";

            message.className = removed
                ? "tc-positive"
                : "tc-negative";

            updateStatus();
        });

        updateStatus();

        return container;
    }
};