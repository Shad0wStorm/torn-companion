import {
    API_KEY_STORAGE,
    ApiKeyService
} from "./api-key-service";

export type CredentialStorageListener = (
    name: string,
    oldValue: unknown,
    newValue: unknown,
    remote: boolean
) => void;

export interface CredentialMonitorAdapter {
    addListener(
        key: string,
        listener: CredentialStorageListener
    ): number;

    removeListener(id: number): void;
}

export class CredentialMonitor {
    private listenerId: number | null = null;

    constructor(
        private readonly credentials: ApiKeyService,
        private readonly adapter: CredentialMonitorAdapter
    ) {}

    public start(): void {
        if (this.listenerId !== null) {
            return;
        }

        this.listenerId = this.adapter.addListener(
            API_KEY_STORAGE,
            (_name, oldValue, newValue, remote) => {
                if (!remote) {
                    return;
                }

                this.credentials.notifyExternalChange(
                    oldValue,
                    newValue
                );
            }
        );
    }

    public stop(): void {
        if (this.listenerId === null) {
            return;
        }

        this.adapter.removeListener(
            this.listenerId
        );

        this.listenerId = null;
    }

    public get isRunning(): boolean {
        return this.listenerId !== null;
    }
}