import type { CompanionTool } from "../../types/tools";
import { apiKeyService } from "../../core/api/credentials";
import { tornApi } from "../../core/api/api";
import { ApiError } from "../../core/api/api-error";
import { createAutomaticRetrievalSettings } from "../components/automatic-retrieval-settings";
import { createPlayerCacheSettings } from "../components/player-cache-settings";
import { hasPlayerDataModules } from "../../core/module-requirements";

export const settingsTool: CompanionTool = {
    id: "settings",
    name: "Settings",
    description: "Manage your API connection.",
    icon: "⚙️",
    category: "settings",
    requiresCredentials: true,

    render(): HTMLElement {
        const container = document.createElement("div");

        container.innerHTML = `
            <h3>Settings</h3>

            <h3>Torn API Connection</h3>

            <div
                data-status
                aria-live="polite"
            ></div>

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
                data-action="verify-key"
            >
                Verify connection
            </button>

            <button
                type="button"
                class="tc-full-width"
                data-action="remove-key"
            >
                Remove API key
            </button>

            <p data-message aria-live="polite"></p>
            <div
                data-connection-details
                aria-live="polite"
            ></div>

            <hr>

            <h3>API Terms of Service</h3>

            <table class="tc-api-disclosure">
                <tbody>
                    <tr>
                        <th scope="row">Data storage</th>
                        <td>Local only. Player responses are held in memory. With explicit permission, the latest complete player snapshot is also stored in local userscript storage with a five-minute validity period. Expired snapshots are removed during cache maintenance.</td>
                    </tr>
                    <tr>
                        <th scope="row">Data sharing</th>
                        <td>Nobody. Requests are sent directly to Torn.</td>
                    </tr>
                    <tr>
                        <th scope="row">Purpose</th>
                        <td>Personal gameplay information, resource monitoring, faction chain monitoring and planning tools.</td>
                    </tr>
                    <tr>
                        <th scope="row">Key storage</th>
                        <td>Stored in local userscript storage and used only for authorised API requests. Credential fingerprints associate storage consent and cached information with the configured API key.</td>
                    </tr>
                    <tr>
                        <th scope="row">Access level</th>
                        <td>Public Access for connection verification. Minimal Access or an appropriate custom key with the required user bars selection for player information.</td>
                    </tr>
                    <tr>
    <th scope="row">Access level</th>
    <td>
        Public Access for connection verification.
        Minimal Access or an appropriate custom
        key for player resource information.
    </td>
</tr>
                </tbody>
            </table>

            <p>
    Persistent player storage is optional and disabled
    by default. Disabling persistent storage or automatic
    retrieval requests removal of the stored snapshot.
    No historical player records are collected.
</p>
            <p>
    All API requests are read-only.

    Player information may be retrieved
    manually or automatically with your
    explicit consent.

    Automatic retrieval runs approximately
    every 30 seconds while Torn is visible,
    subject to request limits and API availability.

    No gameplay actions are automated.
</p>

            <a
                href="https://staticfiles.torn.com/api.html"
                target="_blank"
                rel="noopener noreferrer"
            >
                Official Torn API documentation
            </a>
        `;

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

        const verifyButton =
            container.querySelector<HTMLButtonElement>(
                '[data-action="verify-key"]'
            )!;

        const connectionDetails =
            container.querySelector<HTMLDivElement>(
                "[data-connection-details]"
            )!;

        let isVerifying = false;

        function updateStatus(): void {
            try {
                const hasKey = apiKeyService.hasKey();

                status.textContent = hasKey
                    ? "API key saved – not verified"
                    : "API key not configured";

                status.className = hasKey
                    ? "tc-warning"
                    : "";

                saveButton.disabled = isVerifying;

                removeButton.disabled =
                    !hasKey || isVerifying;

                verifyButton.disabled =
                    !hasKey || isVerifying;

            } catch {
                status.textContent =
                    "Credential storage unavailable.";

                saveButton.disabled = true;
                removeButton.disabled = true;
                verifyButton.disabled = true;
            }
        }

        saveButton.addEventListener("click", () => {
            const value = window.prompt(
                "Enter your Torn API key:"
            );

            if (value === null) {
                return;
            }

            const saved = apiKeyService.saveKey(value);

            message.textContent = saved
                ? "API key saved successfully."
                : "Unable to save. Check the key format and storage permissions.";

            message.className = saved
                ? "tc-positive"
                : "tc-negative";

            connectionDetails.replaceChildren();
            updateStatus();
        });

        removeButton.addEventListener("click", () => {
            const removed = apiKeyService.removeKey();

            message.textContent = removed
                ? "API key removed."
                : "Unable to remove API key.";

            message.className = removed
                ? "tc-positive"
                : "tc-negative";

            connectionDetails.replaceChildren();
            updateStatus();
        });

        verifyButton.addEventListener("click", async () => {
            if (isVerifying) {
                return;
            }

            isVerifying = true;

            updateStatus();

            status.textContent = "Verifying connection...";
            status.className = "tc-warning";

            message.textContent = "";

            connectionDetails.replaceChildren();

            try {
                const info = await tornApi.verifyKey();

                status.textContent = "Connection verified";
                status.className = "tc-positive";

                const player = document.createElement("p");

                player.textContent =
                    `Player ID: ${info.userId}`;

                const access = document.createElement("p");

                access.textContent =
                    `Access level: ${info.accessType}`;

                const version = document.createElement("p");

                version.textContent = "API version: v2";

                const selectionCount = Object.values(
                    info.selections
                ).reduce(
                    (total, selections) =>
                        total + selections.length,
                    0
                );

                const permissions = document.createElement("p");

                permissions.textContent =
                    `Available selections: ${selectionCount}`;

                connectionDetails.append(
                    player,
                    access,
                    version,
                    permissions
                );

                message.textContent =
                    "Successfully connected to Torn.";

                message.className = "tc-positive";

            } catch (error) {
                status.textContent = "Verification failed";
                status.className = "tc-negative";

                message.textContent =
                    error instanceof ApiError
                        ? error.message
                        : "An unexpected API error occurred.";

                message.className = "tc-negative";

            } finally {
                isVerifying = false;

                saveButton.disabled = false;
                removeButton.disabled = false;
                verifyButton.disabled = false;
            }
        });

        updateStatus();
        if (!hasPlayerDataModules()) {
            const notice = document.createElement("p");

            notice.className = "tc-warning";
            notice.textContent = 
            "This build contains no live player-data modules." +
            "Automatic player retrieval and snapshot restoration " +
            "are inactive. Saved preference apply only to builds " +
            "containing compatible modules.";

            container.appendChild(notice);
        }
        container.appendChild(createAutomaticRetrievalSettings());
        container.appendChild(createPlayerCacheSettings());
        return container;
    }
};