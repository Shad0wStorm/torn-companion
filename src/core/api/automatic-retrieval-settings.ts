import { EventService } from
    "../events/event-service";

export type PreferenceChangeOrigin =
    "local" | "external";

export interface AutomaticRetrievalChange {
    enabled: boolean;
    origin: PreferenceChangeOrigin;
}

export interface AutomaticRetrievalStorage {
    getEnabled(): unknown;

    setEnabled(enabled: boolean): void;
}

export class AutomaticRetrievalSettings {
    private readonly changes =
        new EventService<AutomaticRetrievalChange>();

    constructor(
        private readonly storage:
            AutomaticRetrievalStorage,

        private readonly hasCredentials:
            () => boolean
    ) { }

    public isEnabled(): boolean {
        try {
            return (
                this.hasCredentials() &&
                this.storage.getEnabled() === true
            );
        } catch {
            return false;
        }
    }

    public setEnabled(enabled: boolean): boolean {
        try {
            if (
                enabled &&
                !this.hasCredentials()
            ) {
                return false;
            }

            this.storage.setEnabled(enabled);
        } catch {
            if (!enabled && !this.isEnabled()) {
                this.changes.emit({
                    enabled: false,
                    origin: "local"
                });
            }

            return false;
        }

        this.changes.emit({
            enabled: this.isEnabled(),
            origin: "local"
        });

        return true;
    }

    public subscribe(
        listener: (
            enabled: boolean,
            origin: PreferenceChangeOrigin
        ) => void
    ): () => void {
        return this.changes.subscribe(change => {
            listener(
                change.enabled,
                change.origin
            );
        });
    }

    public notifyExternalChange(): void {
        this.changes.emit({
            enabled: this.isEnabled(),
            origin: "external"
        });
    }

    public revoke(): boolean {
        return this.setEnabled(false);
    }
}