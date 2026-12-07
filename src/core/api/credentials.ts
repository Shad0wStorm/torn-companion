import { ApiKeyService } from "./api-key-service";
import { CredentialMonitor } from "./credential-monitor";
import type { CredentialMonitorAdapter } from "./credential-monitor";
import type { StorageAdapter } from "../storage/storage-service";

const credentialStorage: StorageAdapter = {
    getItem(key): string | null {
        return GM_getValue(key, null);
    },

    setItem(key, value): void {
        GM_setValue(key, value);
    },

    removeItem(key): void {
        GM_deleteValue(key);
    }
};

export const apiKeyService = new ApiKeyService(
    credentialStorage
);

const monitorAdapter: CredentialMonitorAdapter = {
    addListener(key, listener): number {
        return GM_addValueChangeListener(
            key,
            listener
        );
    },

    removeListener(id): void {
        GM_removeValueChangeListener(id);
    }
};

export const credentialMonitor =
    new CredentialMonitor(
        apiKeyService,
        monitorAdapter
    );