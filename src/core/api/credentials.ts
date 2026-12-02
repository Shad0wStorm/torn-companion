import { ApiKeyService } from "./api-key-service";

import type {
    StorageAdapter
} from "../storage/storage-service";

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