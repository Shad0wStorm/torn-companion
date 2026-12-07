import { EventService } from
    "../events/event-service";

export interface AutomaticRetrievalStorage {
    getEnabled(): unknown;

    setEnabled(enabled: boolean): void;
}

export class AutomaticRetrievalSettings {
    private readonly changes =
        new EventService<boolean>();

    constructor(
        private readonly storage:
            AutomaticRetrievalStorage,

        private readonly hasCredentials:
            () => boolean
    ) {}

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
            return false;
        }

        this.changes.emit(this.isEnabled());

        return true;
    }

    public subscribe(
        listener: (enabled: boolean) => void
    ): () => void {
        return this.changes.subscribe(listener);
    }

    public revoke(): boolean {
        return this.setEnabled(false);
    }
}