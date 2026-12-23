import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import {
    ApiConnectionService
} from "../src/core/api/api-connection-service";

import {
    ApiError
} from "../src/core/api/api-error";

function setup(hasCredentials = true) {
    let timestamp = 100000;

    const service = new ApiConnectionService(
        hasCredentials,
        () => timestamp
    );

    return {
        service,

        advanceTime(milliseconds: number) {
            timestamp += milliseconds;
        }
    };
}

describe("API connection service lifecycle", () => {
    it("initialises without credentials", () => {
        const { service } = setup(false);

        expect(service.getState().status)
            .toBe("not-configured");
    });

    it("initialises configured credentials as unverified", () => {
        const { service } = setup();

        expect(service.getState().status)
            .toBe("not-verified");
    });

    it("rejects request tracking without credentials", () => {
        const { service } = setup(false);

        expect(service.beginRequest()).toBeNull();

        expect(service.getState().activeRequests)
            .toBe(0);
    });

    it("enters connecting state during initial retrieval", () => {
        const { service } = setup();

        expect(service.beginRequest())
            .not.toBeNull();

        expect(service.getState())
            .toMatchObject({
                status: "connecting",
                activeRequests: 1,
                lastAttemptAt: 100000
            });
    });

    it("records successful API communication", () => {
        const { service, advanceTime } = setup();

        const request = service.beginRequest()!;

        advanceTime(500);

        expect(service.completeRequest(request))
            .toBe(true);

        expect(service.getState())
            .toMatchObject({
                status: "connected",
                activeRequests: 0,
                lastAttemptAt: 100000,
                lastSuccessAt: 100500,
                errorCode: null
            });
    });

    it("preserves connected status during subsequent requests", () => {
        const { service } = setup();

        service.completeRequest(
            service.beginRequest()!
        );

        service.beginRequest();

        expect(service.getState())
            .toMatchObject({
                status: "connected",
                activeRequests: 1
            });
    });

    it("records an initial connection failure", () => {
        const { service, advanceTime } = setup();

        const request = service.beginRequest()!;

        advanceTime(1000);

        expect(
            service.failRequest(
                request,
                new Error("Network failure")
            )
        ).toBe(true);

        expect(service.getState())
            .toMatchObject({
                status: "connection-error",
                activeRequests: 0,
                lastFailureAt: 101000,
                lastSuccessAt: null
            });
    });

    it("records degraded connectivity after previous success", () => {
        const { service } = setup();

        service.completeRequest(
            service.beginRequest()!
        );

        service.failRequest(
            service.beginRequest()!,
            new Error("Network failure")
        );

        expect(service.getState().status)
            .toBe("degraded");
    });

    it("records rate limiting", () => {
        const { service } = setup();

        service.failRequest(
            service.beginRequest()!,
            new ApiError("Rate limited", 5)
        );

        expect(service.getState())
            .toMatchObject({
                status: "rate-limited",
                errorCode: 5,
                activeRequests: 0
            });
    });

    it("records invalid credentials", () => {
        const { service } = setup();

        service.failRequest(
            service.beginRequest()!,
            new ApiError("Invalid API key", 2)
        );

        expect(service.getState())
            .toMatchObject({
                status: "invalid-credentials",
                errorCode: 2
            });
    });

    it("recovers following a successful request", () => {
        const { service, advanceTime } = setup();

        service.failRequest(
            service.beginRequest()!,
            new ApiError("Rate limited", 5)
        );

        advanceTime(60000);

        service.completeRequest(
            service.beginRequest()!
        );

        expect(service.getState())
            .toMatchObject({
                status: "connected",
                errorCode: null,
                lastSuccessAt: 160000,
                lastFailureAt: 100000
            });
    });
});

describe("API connection request management", () => {
    it("tracks concurrent requests independently", () => {
        const { service } = setup();

        const first = service.beginRequest()!;
        const second = service.beginRequest()!;

        expect(service.getState().activeRequests)
            .toBe(2);

        service.completeRequest(first);

        expect(service.getState())
            .toMatchObject({
                status: "connected",
                activeRequests: 1
            });

        service.completeRequest(second);

        expect(service.getState().activeRequests)
            .toBe(0);
    });

    it("rejects duplicate request completion", () => {
        const { service } = setup();

        const request = service.beginRequest()!;

        expect(service.completeRequest(request))
            .toBe(true);

        expect(service.completeRequest(request))
            .toBe(false);

        expect(service.getState().activeRequests)
            .toBe(0);
    });

    it("rejects failure notifications for completed requests", () => {
        const { service } = setup();

        const request = service.beginRequest()!;

        service.completeRequest(request);

        expect(
            service.failRequest(
                request,
                new ApiError("Invalid key", 2)
            )
        ).toBe(false);

        expect(service.getState().status)
            .toBe("connected");
    });

    it("rejects manually constructed request tokens", () => {
        const { service } = setup();

        const request = service.beginRequest()!;

        expect(
            service.completeRequest({
                id: request.id
            })
        ).toBe(false);

        expect(service.getState().activeRequests)
            .toBe(1);
    });

    it("restores unverified status after initial cancellation", () => {
        const { service } = setup();

        const request = service.beginRequest()!;

        expect(service.cancelRequest(request))
            .toBe(true);

        expect(service.getState())
            .toMatchObject({
                status: "not-verified",
                activeRequests: 0,
                lastFailureAt: null,
                lastSuccessAt: null
            });
    });

    it("preserves previous success after cancellation", () => {
        const { service } = setup();

        service.completeRequest(
            service.beginRequest()!
        );

        service.cancelRequest(
            service.beginRequest()!
        );

        expect(service.getState())
            .toMatchObject({
                status: "connected",
                activeRequests: 0,
                lastFailureAt: null
            });
    });

    it("preserves previous failure after cancellation", () => {
        const { service } = setup();

        service.failRequest(
            service.beginRequest()!,
            new ApiError("Rate limited", 5)
        );

        service.cancelRequest(
            service.beginRequest()!
        );

        expect(service.getState())
            .toMatchObject({
                status: "rate-limited",
                errorCode: 5
            });
    });

    it("remains connecting while another initial request is active", () => {
        const { service } = setup();

        const first = service.beginRequest()!;

        service.beginRequest();

        service.cancelRequest(first);

        expect(service.getState())
            .toMatchObject({
                status: "connecting",
                activeRequests: 1
            });
    });
});

describe("API connection credential lifecycle", () => {
    it("resets state when credentials are removed", () => {
        const { service } = setup();

        service.completeRequest(
            service.beginRequest()!
        );

        service.reset(false);

        expect(service.getState()).toEqual({
            status: "not-configured",
            activeRequests: 0,
            lastAttemptAt: null,
            lastSuccessAt: null,
            lastFailureAt: null,
            errorCode: null
        });
    });

    it("resets state when credentials are replaced", () => {
        const { service } = setup();

        service.completeRequest(
            service.beginRequest()!
        );

        service.reset(true);

        expect(service.getState()).toEqual({
            status: "not-verified",
            activeRequests: 0,
            lastAttemptAt: null,
            lastSuccessAt: null,
            lastFailureAt: null,
            errorCode: null
        });
    });

    it("ignores successful requests from previous credentials", () => {
        const { service } = setup();

        const request = service.beginRequest()!;

        service.reset(true);

        expect(service.completeRequest(request))
            .toBe(false);

        expect(service.getState().status)
            .toBe("not-verified");
    });

    it("ignores failed requests from previous credentials", () => {
        const { service } = setup();

        const request = service.beginRequest()!;

        service.reset(true);

        expect(
            service.failRequest(
                request,
                new ApiError("Invalid key", 2)
            )
        ).toBe(false);

        expect(service.getState().status)
            .toBe("not-verified");
    });

    it("does not let obsolete requests affect new active requests", () => {
        const { service } = setup();

        const obsolete = service.beginRequest()!;

        service.reset(true);

        const current = service.beginRequest()!;

        expect(service.cancelRequest(obsolete))
            .toBe(false);

        expect(service.getState().activeRequests)
            .toBe(1);

        expect(service.completeRequest(current))
            .toBe(true);

        expect(service.getState().status)
            .toBe("connected");
    });
});

describe("API connection state subscriptions", () => {
    it("notifies subscribers when state changes", () => {
        const { service } = setup();

        const listener = vi.fn();

        service.subscribe(listener);

        const request = service.beginRequest()!;

        service.completeRequest(request);

        expect(listener)
            .toHaveBeenCalledTimes(2);

        expect(listener)
            .toHaveBeenNthCalledWith(
                1,
                expect.objectContaining({
                    status: "connecting",
                    activeRequests: 1
                })
            );

        expect(listener)
            .toHaveBeenNthCalledWith(
                2,
                expect.objectContaining({
                    status: "connected",
                    activeRequests: 0
                })
            );
    });

    it("supports unsubscribing from state changes", () => {
        const { service } = setup();

        const listener = vi.fn();

        const unsubscribe =
            service.subscribe(listener);

        unsubscribe();

        service.beginRequest();

        expect(listener)
            .not.toHaveBeenCalled();
    });

    it("protects internal state from external mutation", () => {
        const { service } = setup();

        const state = service.getState();

        state.status = "connected";
        state.activeRequests = 999;

        expect(service.getState())
            .toMatchObject({
                status: "not-verified",
                activeRequests: 0
            });
    });

    it("protects internal state from subscriber mutation", () => {
        const { service } = setup();

        service.subscribe(state => {
            state.activeRequests = 999;
            state.status = "invalid-credentials";
        });

        service.beginRequest();

        expect(service.getState())
            .toMatchObject({
                status: "connecting",
                activeRequests: 1
            });
    });

    it("notifies subscribers when credentials are reset", () => {
        const { service } = setup();

        const listener = vi.fn();

        service.subscribe(listener);

        service.reset(false);

        expect(listener)
            .toHaveBeenCalledOnce();

        expect(listener)
            .toHaveBeenCalledWith(
                expect.objectContaining({
                    status: "not-configured"
                })
            );
    });
});

describe("API connection local rate limiting", () => {
    it("reports local rate limiting without recording network activity", () => {
        const { service } = setup();

        expect(service.reportLocalRateLimit())
            .toBe(true);

        expect(service.getState()).toEqual({
            status: "locally-rate-limited",
            activeRequests: 0,
            lastAttemptAt: null,
            lastSuccessAt: null,
            lastFailureAt: null,
            errorCode: null
        });
    });

    it("preserves previous network timestamps", () => {
        const { service, advanceTime } = setup();

        service.completeRequest(
            service.beginRequest()!
        );

        const previous = service.getState();

        advanceTime(1000);

        service.reportLocalRateLimit();

        expect(service.getState()).toEqual({
            ...previous,
            status: "locally-rate-limited"
        });
    });

    it("ignores local rate limiting without credentials", () => {
        const { service } = setup(false);

        expect(service.reportLocalRateLimit())
            .toBe(false);

        expect(service.getState().status)
            .toBe("not-configured");
    });

    it.each([2, 5])(
        "preserves existing Torn API error %i",
        code => {
            const { service } = setup();

            service.failRequest(
                service.beginRequest()!,
                new ApiError("Test error", code)
            );

            const previous = service.getState();

            expect(service.reportLocalRateLimit())
                .toBe(false);

            expect(service.getState())
                .toEqual(previous);
        }
    );

    it("does not emit duplicate local rate-limit notifications", () => {
        const { service } = setup();

        const listener = vi.fn();

        service.subscribe(listener);

        service.reportLocalRateLimit();

        expect(service.reportLocalRateLimit())
            .toBe(false);

        expect(listener)
            .toHaveBeenCalledTimes(1);
    });

    it("recovers from local rate limiting following success", () => {
        const { service } = setup();

        service.reportLocalRateLimit();

        service.completeRequest(
            service.beginRequest()!
        );

        expect(service.getState().status)
            .toBe("connected");
    });
});