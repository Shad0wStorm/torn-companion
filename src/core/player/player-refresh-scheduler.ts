import { API_POLICIES } from
    "../api/api-policies";

import type { PlayerDataState } from
    "../../types/player-state";

export interface PlayerRefreshDependencies {
    isEnabled(): boolean;

    isVisible(): boolean;

    acquireBudget(): Promise<boolean>;

    isRequestCurrent(): boolean;

    refresh(): Promise<void>;

    getState(): PlayerDataState;

    suspend(): void;
}

export class PlayerRefreshScheduler {
    private running = false;

    private busy = false;

    private timer:
        ReturnType<typeof setTimeout> | null = null;

    private nextAllowedAt = 0;

    private retryDelay: number =
        API_POLICIES.INITIAL_RETRY_DELAY_MS;

    private suspended = false;

    private generation = 0;

    constructor(
        private readonly dependencies:
            PlayerRefreshDependencies,

        private readonly now:
            () => number = () => Date.now()
    ) { }

    public start(): void {
        if (this.running) {
            return;
        }

        this.running = true;

        void this.tick();
    }

    public stop(): void {
        this.running = false;

        this.generation++;

        if (this.timer !== null) {
            clearTimeout(this.timer);

            this.timer = null;
        }
    }

    public wake(): void {
        if (!this.running || this.busy) {
            return;
        }

        if (this.timer !== null) {
            clearTimeout(this.timer);

            this.timer = null;
        }

        void this.tick();
    }

    public resetSuspension(): void {
        this.generation++;

        this.suspended = false;

        this.nextAllowedAt = 0;

        this.retryDelay =
            API_POLICIES.INITIAL_RETRY_DELAY_MS;
    }

    private canRefresh(): boolean {
        return (
            this.running &&
            !this.suspended &&
            this.dependencies.isEnabled() &&
            this.dependencies.isVisible() &&
            this.now() >= this.nextAllowedAt
        );
    }

    private schedule(): void {
        if (!this.running) {
            return;
        }

        if (this.timer !== null) {
            clearTimeout(this.timer);
        }

        this.timer = setTimeout(() => {
            this.timer = null;

            void this.tick();
        }, API_POLICIES.PLAYER_SCHEDULER_CHECK_INTERVAL_MS);
    }

    private suspend(): void {
        this.suspended = true;

        this.dependencies.suspend();
    }

    private async tick(): Promise<void> {
        if (!this.running || this.busy) {
            return;
        }

        this.busy = true;

        const generation = this.generation;

        try {
            if (!this.canRefresh()) {
                return;
            }

            const state =
                this.dependencies.getState();

            if (state.status === "loading") {
                return;
            }
            if (
                state.status === "ready" &&
                state.bars &&
                state.chain
            ) {
                const oldestSnapshot = Math.min(
                    state.bars.fetchedAt,
                    state.chain.fetchedAt
                );

                const age =
                    this.now() - oldestSnapshot;

                if (
                    age >= 0 &&
                    age < API_POLICIES.PLAYER_REFRESH_INTERVAL_MS
                ) {
                    return;
                }
            }
            const acquired =
                await this.dependencies.acquireBudget();

            if (
                !acquired ||
                generation !== this.generation ||
                !this.canRefresh() ||
                !this.dependencies.isRequestCurrent()
            ) {
                return;
            }
            const requestStartedAt = this.now();
            await this.dependencies.refresh();

            if (
                generation !== this.generation ||
                !this.dependencies.isRequestCurrent()
            ) {
                return;
            }

            const result =
                this.dependencies.getState();

            if (
                result.status === "error" ||
                result.status === "partial"
            ) {
                if (
                    !result.failure ||
                    result.failure.action === "stop"
                ) {
                    this.suspend();

                    return;
                }

                this.nextAllowedAt =
                    this.now() + this.retryDelay;

                this.retryDelay = Math.min(
                    this.retryDelay * 2,
                    API_POLICIES.MAX_RETRY_DELAY_MS
                );

                return;
            }

            this.retryDelay =
                API_POLICIES.INITIAL_RETRY_DELAY_MS;

            this.nextAllowedAt =
                requestStartedAt +
                API_POLICIES.PLAYER_REFRESH_INTERVAL_MS;

        } catch {
            if (
                generation === this.generation &&
                this.dependencies.isRequestCurrent()
            ) {
                this.suspend();
            }
        } finally {
            this.busy = false;

            this.schedule();
        }
    }
}