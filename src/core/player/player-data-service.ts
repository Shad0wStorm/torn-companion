import { EventService } from
    "../events/event-service";

import { ApiError } from
    "../api/api-error";

import type {
    ApiRequestOptions,
    PlayerBarsSnapshot,
    PlayerChainSnapshot
} from "../../types/torn-api";

import type {
    PlayerDataState,
    CachedPlayerSnapshot
} from "../../types/player-state";

import { getApiErrorAction } from "../api/api-error-policy";
import { getSnapshotAge, getSnapshotFreshness } from "./cache/player-snapshot-cache";
import { isPersistentPlayerSnapshot } from "./cache/player-snapshot-validator";
import type { CacheCredentialContext } from "./cache/credential-bound-cache";

export interface PlayerDataSource {
    getPlayerBars(
        options: ApiRequestOptions
    ): Promise<PlayerBarsSnapshot>;

    getPlayerChain(
        options: ApiRequestOptions
    ): Promise<PlayerChainSnapshot>;
}

function createInitialState(): PlayerDataState {
    return {
        status: "idle",
        bars: null,
        chain: null,
        error: null
    };
}

export interface PlayerDataPersistence {
    captureContext():
        Promise<CacheCredentialContext | null>;

    save(
        context: CacheCredentialContext,
        bars: PlayerBarsSnapshot,
        chain: PlayerChainSnapshot
    ): Promise<boolean>;
}

export class PlayerDataService {
    private state = createInitialState();

    private readonly changes =
        new EventService<PlayerDataState>();

    private pending: Promise<void> | null = null;
    private pendingAutomatic = false;

    private generation = 0;

    constructor(
        private readonly source: PlayerDataSource,

        private readonly persistence?: PlayerDataPersistence
    ) { }

    public getState(): PlayerDataState {
        return structuredClone(this.state);
    }

    public subscribe(
        listener: (state: PlayerDataState) => void
    ): () => void {
        return this.changes.subscribe(() => {
            listener(this.getState());
        });
    }

    private updateState(
        state: PlayerDataState
    ): void {
        this.state = state;

        this.changes.emit(this.getState());
    }

    public async restore(
        loadSnapshot: () => Promise<CachedPlayerSnapshot | null>,
        allowNewer: boolean = false,
        canApply: (snapshot: CachedPlayerSnapshot) => boolean =
            () => true
    ): Promise<boolean> {
        const generation = this.generation;

        if (
            this.pending ||
            (
                !allowNewer &&
                this.state.status !== "idle"
            )
        ) {
            return false;
        }

        try {
            const cached = await loadSnapshot();

            if (!cached) {
                return false;
            }

            if (
                generation !== this.generation ||
                this.pending ||
                (
                    !allowNewer &&
                    this.state.status !== "idle"
                )
            ) {
                return false;
            }

            if (
                !isPersistentPlayerSnapshot(
                    cached.snapshot
                )
            ) {
                return false;
            }

            const ageMs = getSnapshotAge(
                cached.snapshot
            );

            if (
                getSnapshotFreshness(ageMs) === "expired"
            ) {
                return false;
            }

            if (allowNewer) {
                const incomingBars =
                    cached.snapshot.bars.fetchedAt;

                const incomingChain =
                    cached.snapshot.chain.fetchedAt;

                const currentBars =
                    this.state.bars?.fetchedAt ?? -1;

                const currentChain =
                    this.state.chain?.fetchedAt ?? -1;

                if (
                    incomingBars < currentBars ||
                    incomingChain < currentChain
                ) {
                    return false;
                }

                if (
                    incomingBars === currentBars &&
                    incomingChain === currentChain
                ) {
                    return false;
                }
            }

            if (!canApply(cached)) {
                return false;
            }

            this.updateState({
                status: "ready",

                bars: structuredClone(
                    cached.snapshot.bars
                ),

                chain: structuredClone(
                    cached.snapshot.chain
                ),

                error: null,

                origin: "cache"
            });

            return true;
        } catch {
            return false;
        }
    }

    private isRequestAuthorised(
        options: ApiRequestOptions
    ): boolean {
        try {
            return (
                options.canRequest === undefined ||
                options.canRequest() === true
            );
        } catch {
            return false;
        }
    }

    private cancelUnauthorisedRequest(
        options: ApiRequestOptions,
        generation: number
    ): boolean {
        if (generation !== this.generation) {
            return true;
        }

        if (this.isRequestAuthorised(options)) {
            return false;
        }

        this.clear();

        return true;
    }

    public refresh(
        options: ApiRequestOptions = {
            forceRefresh: true
        }
    ): Promise<void> {
        if (!this.isRequestAuthorised(options)) {
            return Promise.resolve();
        }

        if (this.pending) {
            if (this.pendingAutomatic && options.canRequest === undefined) {
                return this.pending.then(() => {
                    if (this.state.status === "idle") {
                        return this.refresh(options);
                    }
                });
            }

            return this.pending;
        }

        const generation = this.generation;

        const request = Promise.resolve()
            .then(() => {
                if (
                    this.cancelUnauthorisedRequest(
                        options,
                        generation
                    )
                ) {
                    return;
                }

                return this.retrieve(
                    options,
                    generation
                );
            })
            .finally(() => {
                if (this.pending === request) {
                    this.pending = null;
                    this.pendingAutomatic = false;
                }
            });

        this.pending = request;
        this.pendingAutomatic = options.canRequest !== undefined;

        this.updateState({
            ...this.state,
            status: "loading",
            error: null,
            failure: undefined
        });

        return request;
    }

    private async retrieve(
        options: ApiRequestOptions,
        generation: number
    ): Promise<void> {
        let cacheContext: CacheCredentialContext | null = null;

        if (this.persistence) {
            try {
                cacheContext =
                    await this.persistence.captureContext();
            } catch {
                // Persistence must not prevent live retrieval.
            }
        }

        if (this.cancelUnauthorisedRequest(options, generation)) {
            return;
        }

        const results = await Promise.allSettled([
            Promise.resolve().then(() =>
                this.source.getPlayerBars(options)
            ),

            Promise.resolve().then(() =>
                this.source.getPlayerChain(options)
            )
        ]);

        if (this.cancelUnauthorisedRequest(options, generation)) {
            return;
        }

        const [barsResult, chainResult] = results;

        const bars =
            barsResult.status === "fulfilled"
                ? barsResult.value
                : null;

        const chain =
            chainResult.status === "fulfilled"
                ? chainResult.value
                : null;

        const failure =
            results.find(
                result =>
                    result.status === "rejected"
            );

        const error =
            failure?.status === "rejected"
                ? failure.reason instanceof ApiError
                    ? failure.reason.message
                    : "Unable to retrieve player data."
                : null;

        const failures = results.filter(
            result => result.status === "rejected"
        );

        const selectedFailure =
            failures.find(
                result =>
                    getApiErrorAction(result.reason) === "stop"
            ) ?? failures[0];

        const reason = selectedFailure?.reason;

        const previousBars = 
            this.state.origin === "live" ? this.state.bars : null;
        const previousChain = 
            this.state.origin === "live" ? this.state.chain : null;
        
        const retainPrevious = 
            selectedFailure !== undefined &&
            getApiErrorAction(reason) !== "stop";
            
        const displayedBars = bars ?? (retainPrevious ? previousBars : null);
        const displayedChain = chain ?? (retainPrevious ? previousChain : null);

        this.updateState({
            status: bars && chain
                ? "ready"
                : bars || chain
                    ? "partial"
                    : "error",

            bars: displayedBars,
            chain: displayedChain,
            error,

            origin: displayedBars || displayedChain ? "live" : undefined,
            ...(!bars && displayedBars ? { barsStale: true }: {}),
            ...(!chain && displayedChain ? { chainStale: true }: {}),

            failure: selectedFailure
                ? {
                    action: getApiErrorAction(reason),

                    code: reason instanceof ApiError
                        ? reason.code
                        : undefined
                }
                : undefined

        });

        if (
            generation === this.generation &&
            this.isRequestAuthorised(options) &&
            this.persistence &&
            cacheContext &&
            bars &&
            chain
        ) {
            try {
                await this.persistence.save(
                    cacheContext,
                    bars,
                    chain
                );
            } catch {
                // Live player data remains available
                // even if persistent storage fails.
            }
        }
    }

    public clearCachedData(): boolean {
        if (this.state.origin !== "cache") {
            return false;
        }

        this.clear();

        return true;
    }

    public expireCachedData(
        now: number = Date.now()
    ): boolean {
        if (
            this.state.origin !== "cache" ||
            !this.state.bars ||
            !this.state.chain
        ) {
            return false;
        }

        try {
            const ageMs = getSnapshotAge(
                {
                    bars: this.state.bars,
                    chain: this.state.chain
                },
                now
            );

            if (
                getSnapshotFreshness(ageMs) !== "expired"
            ) {
                return false;
            }
        } catch {
            // Invalid timestamps must not remain visible.
        }

        this.clear();
        return true;
    }

    public clear(): void {
        this.generation++;

        this.pending = null;
        this.pendingAutomatic = false;

        this.updateState(
            createInitialState()
        );
    }
}