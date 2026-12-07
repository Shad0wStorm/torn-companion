import { API_POLICIES } from "./api-policies";

export interface AutomaticRequestStorage {
    getLastRequest(): unknown;
    setLastRequest(timestamp: number): void;
}

export interface RequestLock {
    runExclusive(
        action: () => boolean
    ): Promise<boolean>;
}

export class AutomaticRequestGate {
    constructor(
        private readonly storage: AutomaticRequestStorage,
        private readonly lock: RequestLock,
        private readonly intervalMs: number =
            API_POLICIES.PLAYER_REFRESH_INTERVAL_MS,
        private readonly now: () => number =
            () => Date.now()
    ) {}

    public async tryAcquire(): Promise<boolean> {
        try {
            return await this.lock.runExclusive(() => {
                const currentTime = this.now();

                const lastRequest =
                    this.storage.getLastRequest();

                if (lastRequest !== null) {
                    if (
                        typeof lastRequest !== "number" ||
                        !Number.isFinite(lastRequest) ||
                        lastRequest < 0
                    ) {
                        return false;
                    }

                    if (
                        currentTime - lastRequest <
                        this.intervalMs
                    ) {
                        return false;
                    }
                }

                this.storage.setLastRequest(
                    currentTime
                );

                return true;
            });
        } catch {
            return false;
        }
    }
}