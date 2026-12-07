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
    PlayerDataState
} from "../../types/player-state";

import { getApiErrorAction } from "../api/api-error-policy";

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

export class PlayerDataService {
    private state = createInitialState();

    private readonly changes =
        new EventService<PlayerDataState>();

    private pending:
        Promise<void> | null = null;

    private generation = 0;

    constructor(
        private readonly source: PlayerDataSource
    ) {}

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

    public refresh(
        options: ApiRequestOptions = {
            forceRefresh: true
        }
    ): Promise<void> {
        if (this.pending) {
            return this.pending;
        }

        const generation = this.generation;

        const request = Promise.resolve()
            .then(() => {
                if (generation !== this.generation) {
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
                }
            });

        this.pending = request;

        this.updateState({
            status: "loading",
            bars: null,
            chain: null,
            error: null
        });

        return request;
    }

    private async retrieve(
        options: ApiRequestOptions,
        generation: number
    ): Promise<void> {
        const results = await Promise.allSettled([
            Promise.resolve().then(() =>
                this.source.getPlayerBars(options)
            ),

            Promise.resolve().then(() =>
                this.source.getPlayerChain(options)
            )
        ]);

        if (generation !== this.generation) {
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

this.updateState({
    status: bars && chain
        ? "ready"
        : bars || chain
            ? "partial"
            : "error",

    bars,
    chain,
    error,

    failure: selectedFailure
        ? {
            action: getApiErrorAction(reason),

            code: reason instanceof ApiError
                ? reason.code
                : undefined
        }
        : undefined
});
    }

    public clear(): void {
        this.generation++;

        this.pending = null;

        this.updateState(
            createInitialState()
        );
    }
}