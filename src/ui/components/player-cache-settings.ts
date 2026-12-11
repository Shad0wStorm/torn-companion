import {
    automaticRetrieval
} from "../../core/api/automatic-retrieval";

import {
    enablePlayerCacheConsent,
    revokePlayerCacheConsent,
    hasPlayerCacheConsent,
    subscribePlayerCacheConsent
} from "../../core/player/cache/player-cache-consent";

import {
    registerComponentCleanup
} from "./component-lifecycle";

import {
    requireElement
} from "../../utils/dom";

export function createPlayerCacheSettings(): HTMLElement {
    const container = document.createElement("section");

    container.className = "tc-cache-settings";

    container.innerHTML = `
        <h4>Persistent player data</h4>

        <label class="tc-cache-option">
            <input
                type="checkbox"
                data-cache-enabled
                disabled
            />
            Remember player data between page loads
        </label>

        <p>
            Restore your latest player information
            immediately after reloading Torn.
        </p>

        <small>
            Only the latest complete player snapshot
            is stored locally. Snapshots expire after
            five minutes and are removed during cache
            maintenance. Automatic player updates
            must be enabled.
        </small>

        <p
            data-cache-status
            aria-live="polite"
        ></p>
    `;

    const checkbox = requireElement<HTMLInputElement>(
        container,
        "[data-cache-enabled]"
    );

    const status = requireElement<HTMLElement>(
        container,
        "[data-cache-status]"
    );

    let busy = false;
    let disposed = false;
    let renderRevision = 0;

    async function updateState(): Promise<void> {
        const revision = ++renderRevision;

        const automaticEnabled =
            automaticRetrieval.isEnabled();

        const enabled = automaticEnabled &&
            await hasPlayerCacheConsent();

        if (
            disposed ||
            revision !== renderRevision
        ) {
            return;
        }

        checkbox.checked = enabled;

        checkbox.disabled =
            busy || !automaticEnabled;

        status.textContent = !automaticEnabled
            ? "Enable automatic player updates first."
            : enabled
                ? "Persistent player storage enabled."
                : "Player data is held in memory only.";

        status.className = enabled
            ? "tc-positive"
            : "";
    }

    checkbox.addEventListener("change", async () => {
        if (busy || disposed) {
            return;
        }

        busy = true;
        checkbox.disabled = true;

        const enabled = checkbox.checked;

        const saved = enabled
            ? await enablePlayerCacheConsent()
            : revokePlayerCacheConsent();

        busy = false;

        await updateState();

        if (!saved && !disposed) {
            status.textContent =
                "Unable to update persistent storage settings.";

            status.className = "tc-negative";
        }
    });

    const unsubscribeConsent =
        subscribePlayerCacheConsent(() => {
            void updateState();
        });

    const unsubscribeAutomatic =
        automaticRetrieval.subscribe(() => {
            void updateState();
        });

    registerComponentCleanup(container, () => {
        disposed = true;
        renderRevision++;

        unsubscribeConsent();
        unsubscribeAutomatic();
    });

    void updateState();

    return container;
}