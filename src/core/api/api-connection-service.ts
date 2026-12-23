import { EventService } from "../events/event-service";

import { ApiError } from "./api-error";

import {
    createApiConnectionState
} from "./api-connection-state";

import {
    classifyApiConnectionError
} from "./api-connection-error";

import type {
    ApiConnectionState,
    ApiConnectionStatus
} from "../../types/api-connection";

export interface ApiConnectionRequest {
    readonly id: number;
}

export class ApiConnectionService {
    private state: ApiConnectionState;

    private settledStatus: ApiConnectionStatus;

    private nextRequestId = 0;

    private readonly activeRequests =
        new Set<ApiConnectionRequest>();

    private readonly changes =
        new EventService<ApiConnectionState>();

    constructor(
        hasCredentials: boolean = false,

        private readonly now: () => number =
            () => Date.now()
    ) {
        this.state =
            createApiConnectionState(hasCredentials);

        this.settledStatus = this.state.status;
    }

    public getState(): ApiConnectionState {
        return { ...this.state };
    }

    public subscribe(
        listener: (state: ApiConnectionState) => void
    ): () => void {
        return this.changes.subscribe(
            () => listener(this.getState())
        );
    }

    private publish(): void {
        this.state.activeRequests =
            this.activeRequests.size;

        this.state.status =
            this.activeRequests.size > 0 &&
            this.settledStatus === "not-verified"
                ? "connecting"
                : this.settledStatus;

        this.changes.emit(this.getState());
    }

    public reset(hasCredentials: boolean): void {
        this.activeRequests.clear();

        this.state =
            createApiConnectionState(hasCredentials);

        this.settledStatus = this.state.status;

        this.publish();
    }

    public beginRequest(): ApiConnectionRequest | null {
        if (this.settledStatus === "not-configured") {
            return null;
        }

        const request: ApiConnectionRequest =
            Object.freeze({
                id: ++this.nextRequestId
            });

        this.activeRequests.add(request);

        this.state.lastAttemptAt = this.now();

        this.publish();

        return request;
    }

    public completeRequest(
        request: ApiConnectionRequest
    ): boolean {
        if (!this.activeRequests.delete(request)) {
            return false;
        }

        this.settledStatus = "connected";

        this.state.lastSuccessAt = this.now();

        this.state.errorCode = null;

        this.publish();

        return true;
    }

    public failRequest(
        request: ApiConnectionRequest,
        error: unknown
    ): boolean {
        if (!this.activeRequests.delete(request)) {
            return false;
        }

        this.settledStatus =
            classifyApiConnectionError(
                error,
                this.state.lastSuccessAt !== null
            );

        this.state.lastFailureAt = this.now();

        this.state.errorCode =
            error instanceof ApiError
                ? error.code ?? null
                : null;

        this.publish();

        return true;
    }

    public reportLocalRateLimit(): boolean {
        if(this.settledStatus === "not-configured") {
            return false;
        }
        if(this.settledStatus === "invalid-credentials") {
            return false;
        }
        if(this.settledStatus === "rate-limited") {
            return false;
        }
        if(this.settledStatus === "locally-rate-limited") {
            return false;
        }

        this.settledStatus = "locally-rate-limited";

        this.state.errorCode = null;

        this.publish();

        return true;
    }

    public cancelRequest(
        request: ApiConnectionRequest
    ): boolean {
        if (!this.activeRequests.delete(request)) {
            return false;
        }

        this.publish();

        return true;
    }
}