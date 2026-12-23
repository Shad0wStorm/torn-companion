import type { StorageAdapter } from "../storage/storage-service";
import { EventService } from "../events/event-service";
import type { CredentialChangeEvent } from "../../types/events";

export const API_KEY_STORAGE = "torn-companion:api-key";

export function isValidApiKeyFormat(
    value: unknown
): value is string {
    return (
        typeof value === "string" &&
        /^[a-zA-Z0-9]{16}$/.test(value)
    );
}

export class ApiKeyService {
    private readonly changes =
        new EventService<CredentialChangeEvent>();

    private revision = 0;

    constructor(
        private readonly storage: StorageAdapter
    ) { }

    public getKey(): string | null {
        const key =
            this.storage.getItem(API_KEY_STORAGE);

        return isValidApiKeyFormat(key)
            ? key
            : null;
    }

    public hasKey(): boolean {
        return this.getKey() !== null;
    }

    public getRevision(): number {
        return this.revision;
    }

    public subscribe(
        listener: (event: CredentialChangeEvent) => void
    ): () => void {
        return this.changes.subscribe(listener);
    }

    public notifyExternalChange(
        previousValue: unknown,
        currentValue: unknown
    ): void {
        const previousKey = isValidApiKeyFormat(previousValue)
            ? previousValue
            : null;

        const currentKey = isValidApiKeyFormat(currentValue)
            ? currentValue
            : null;

        if (previousKey === currentKey) {
            return;
        }

        this.notifyChange("external");
    }

    private notifyChange(
        reason: CredentialChangeEvent["reason"]
    ): void {
        this.revision++;

        this.changes.emit({
            type: "credentials-changed",
            reason,
            timestamp: Date.now()
        });
    }

    public saveKey(value: string): boolean {
        const key = value.trim();

        if (!isValidApiKeyFormat(key)) {
            return false;
        }

        try {
            const previousKey = this.getKey();

            this.storage.setItem(
                API_KEY_STORAGE,
                key
            );

            if (previousKey !== key) {
                this.notifyChange("saved");
            }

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

            this.notifyChange("removed");

            return true;

        } catch {
            return false;
        }
    }
}