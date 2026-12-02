import type {
    StorageAdapter
} from "../storage/storage-service";

const API_KEY_STORAGE = "torn-companion:api-key";

export function isValidApiKeyFormat(value: unknown):value is string {
    return (
        typeof value === "string" &&
        /^[a-zA-Z0-9]{16}$/.test(value)
    );
}

export class ApiKeyService {
    constructor(
        private readonly storage: StorageAdapter
    ) {

    }

    public getKey(): string | null {
        const key = this.storage.getItem(
            API_KEY_STORAGE
        );

        return isValidApiKeyFormat(key)
            ? key
            : null;
    }

    public hasKey(): boolean {
        return this.getKey() !== null;
    }

    public saveKey(value: string): boolean {
        const key = value.trim();

        if (!isValidApiKeyFormat(key)) {
            return false;
        }

        try {
            this.storage.setItem(
                API_KEY_STORAGE,
                key
            );

            return true;
        } catch {
            return false;
        }
    }

    public removeKey(): boolean {
        try {
            this.storage.removeItem(
                API_KEY_STORAGE
            );

            return true;
        } catch {
            return false;
        }
    }
}