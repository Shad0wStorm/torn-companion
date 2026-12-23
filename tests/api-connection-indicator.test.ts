// @vitest-environment jsdom

import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest";

import { apiConnection } from
    "../src/core/api/api-connection";

import { ApiError } from
    "../src/core/api/api-error";

import { createApiConnectionIndicator } from
    "../src/ui/components/api-connection-indicator";

import { disposeComponent } from
    "../src/ui/components/component-lifecycle";

import { requireElement } from
    "../src/utils/dom";

vi.mock(
    "../src/core/api/api-connection",
    async () => {
        const { ApiConnectionService } =
            await import(
                "../src/core/api/api-connection-service"
            );

        return {
            apiConnection:
                new ApiConnectionService(
                    false,
                    () => 100000
                )
        };
    }
);

let elements: HTMLElement[];

function setup() {
    const container =
        createApiConnectionIndicator();

    elements.push(container);

    return {
        container,

        label: requireElement<HTMLElement>(
            container,
            ".tc-api-connection-label"
        ),

        timestamp: requireElement<HTMLElement>(
            container,
            ".tc-api-connection-time"
        ),

        dot: requireElement<HTMLElement>(
            container,
            ".tc-api-connection-dot"
        )
    };
}

function completeRequest(): void {
    apiConnection.completeRequest(
        apiConnection.beginRequest()!
    );
}

function failRequest(code?: number): void {
    apiConnection.failRequest(
        apiConnection.beginRequest()!,
        new ApiError("Test error", code)
    );
}

beforeEach(() => {
    elements = [];

    apiConnection.reset(false);
});

afterEach(() => {
    for (const element of elements) {
        disposeComponent(element);

        element.remove();
    }

    apiConnection.reset(false);
});

describe("API connection indicator", () => {
    it("displays missing credentials", () => {
        const { container, label } = setup();

        expect(label.textContent)
            .toBe("API not configured");

        expect(container.dataset.connectionStatus)
            .toBe("not-configured");

        expect(container.dataset.connectionColour)
            .toBe("neutral");
    });

    it("displays unverified credentials", () => {
        apiConnection.reset(true);

        const { container, label } = setup();

        expect(label.textContent)
            .toBe("API not verified");

        expect(container.dataset.connectionColour)
            .toBe("warning");
    });

    it("displays an initial connection attempt", () => {
        apiConnection.reset(true);

        const { container, label } = setup();

        apiConnection.beginRequest();

        expect(label.textContent)
            .toBe("Connecting to API");

        expect(container.dataset.connectionColour)
            .toBe("info");
    });

    it("displays successful API communication", () => {
        apiConnection.reset(true);

        const { container, label } = setup();

        completeRequest();

        expect(label.textContent)
            .toBe("API connected");

        expect(container.dataset.connectionColour)
            .toBe("positive");
    });

    it("displays degraded API communication", () => {
        apiConnection.reset(true);

        const { container, label } = setup();

        completeRequest();

        failRequest();

        expect(label.textContent)
            .toBe("API degraded");

        expect(container.dataset.connectionColour)
            .toBe("warning");
    });

    it("displays Torn API rate limiting", () => {
        apiConnection.reset(true);

        const { container, label } = setup();

        failRequest(5);

        expect(label.textContent)
            .toBe("Torn API rate limited");

        expect(container.dataset.connectionColour)
            .toBe("warning");
    });

    it("displays Companion rate limiting", () => {
        apiConnection.reset(true);

        const { container, label } = setup();

        apiConnection.reportLocalRateLimit();

        expect(label.textContent)
            .toBe("Companion rate limited");

        expect(container.dataset.connectionColour)
            .toBe("warning");
    });

    it("displays an initial connection failure", () => {
        apiConnection.reset(true);

        const { container, label } = setup();

        failRequest();

        expect(label.textContent)
            .toBe("API connection error");

        expect(container.dataset.connectionColour)
            .toBe("negative");
    });

    it("displays rejected credentials", () => {
        apiConnection.reset(true);

        const { container, label } = setup();

        failRequest(2);

        expect(label.textContent)
            .toBe("API credentials rejected");

        expect(container.dataset.connectionColour)
            .toBe("negative");
    });
});

describe("API connection indicator timestamps", () => {
    it("initially hides the success timestamp", () => {
        const { timestamp } = setup();

        expect(timestamp.hidden).toBe(true);

        expect(timestamp.textContent).toBe("");
    });

    it("displays the last successful communication", () => {
        apiConnection.reset(true);

        const { timestamp } = setup();

        completeRequest();

        expect(timestamp.hidden).toBe(false);

        expect(timestamp.textContent).toBe(
            `Last success: ${new Date(
                100000
            ).toLocaleTimeString()}`
        );
    });

    it("preserves the last success following failure", () => {
        apiConnection.reset(true);

        const { timestamp } = setup();

        completeRequest();

        const previous = timestamp.textContent;

        failRequest();

        expect(timestamp.hidden).toBe(false);

        expect(timestamp.textContent)
            .toBe(previous);
    });

    it("clears the timestamp when credentials are replaced", () => {
        apiConnection.reset(true);

        const { label, timestamp } = setup();

        completeRequest();

        apiConnection.reset(true);

        expect(label.textContent)
            .toBe("API not verified");

        expect(timestamp.hidden).toBe(true);

        expect(timestamp.textContent).toBe("");
    });

    it("clears the timestamp when credentials are removed", () => {
        apiConnection.reset(true);

        const { label, timestamp } = setup();

        completeRequest();

        apiConnection.reset(false);

        expect(label.textContent)
            .toBe("API not configured");

        expect(timestamp.hidden).toBe(true);

        expect(timestamp.textContent).toBe("");
    });
});

describe("API connection indicator lifecycle", () => {
    it("provides an accessible status label", () => {
        const { label, dot } = setup();

        expect(label.getAttribute("role"))
            .toBe("status");

        expect(dot.getAttribute("aria-hidden"))
            .toBe("true");
    });

    it("renders previously established connection state", () => {
        apiConnection.reset(true);

        completeRequest();

        const { label, timestamp } = setup();

        expect(label.textContent)
            .toBe("API connected");

        expect(timestamp.hidden).toBe(false);
    });

    it("stops receiving updates after disposal", () => {
        apiConnection.reset(true);

        const { container, label } = setup();

        disposeComponent(container);

        completeRequest();

        expect(label.textContent)
            .toBe("API not verified");
    });

    it("supports multiple indicators independently", () => {
        apiConnection.reset(true);

        const first = setup();

        const second = setup();

        disposeComponent(first.container);

        completeRequest();

        expect(first.label.textContent)
            .toBe("API not verified");

        expect(second.label.textContent)
            .toBe("API connected");
    });

    it("unsubscribes exactly once when disposed", () => {
        const unsubscribe = vi.fn();

        const subscribeSpy = vi.spyOn(
            apiConnection,
            "subscribe"
        ).mockReturnValue(unsubscribe);

        try {
            const { container } = setup();

            disposeComponent(container);

            disposeComponent(container);

            expect(unsubscribe)
                .toHaveBeenCalledTimes(1);
        } finally {
            subscribeSpy.mockRestore();
        }
    });
});