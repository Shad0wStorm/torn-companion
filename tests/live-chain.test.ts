// @vitest-environment jsdom

import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest";

import { createLiveChain } from
    "../src/ui/components/live-chain";

import { disposeComponent } from
    "../src/ui/components/component-lifecycle";

import { requireElement } from
    "../src/utils/dom";

import { playerData } from
    "../src/core/player/player-data";

import { apiKeyService } from
    "../src/core/api/credentials";

import type { PlayerDataState } from
    "../src/types/player-state";

vi.mock(
    "../src/core/player/player-data",
    () => ({
        playerData: {
            getState: vi.fn(),
            subscribe: vi.fn(),
            refresh: vi.fn(),
            clear: vi.fn()
        }
    })
);

vi.mock(
    "../src/core/api/credentials",
    () => ({
        apiKeyService: {
            getKey: vi.fn(),
            getRevision: vi.fn()
        }
    })
);

const idleState: PlayerDataState = {
    status: "idle",
    bars: null,
    chain: null,
    error: null
};

const readyState: PlayerDataState = {
    status: "partial",
    bars: null,
    chain: {
        fetchedAt: 100_000,
        chain: {
            id: 123,
            current: 87,
            maximum: 100
        }
    },
    error: null
};

let currentState: PlayerDataState;

let listener:
    ((state: PlayerDataState) => void)
    | undefined;

let elements: HTMLElement[];

const unsubscribe = vi.fn();

function publish(state: PlayerDataState): void {
    currentState = state;

    listener?.(state);
}

function setup() {
    const onUseChain = vi.fn();

    const container =
        createLiveChain(onUseChain);

    elements.push(container);

    return {
        container,
        onUseChain,

        status: requireElement<HTMLElement>(
            container,
            "[data-chain-status]"
        ),

        value: requireElement<HTMLElement>(
            container,
            "[data-chain-value]"
        ),

        updated: requireElement<HTMLElement>(
            container,
            "[data-chain-updated]"
        ),

        refreshButton:
            requireElement<HTMLButtonElement>(
                container,
                '[data-action="refresh-chain"]'
            ),

        useButton:
            requireElement<HTMLButtonElement>(
                container,
                '[data-action="use-chain"]'
            )
    };
}

beforeEach(() => {
    vi.resetAllMocks();

    elements = [];

    currentState = idleState;

    listener = undefined;

    unsubscribe.mockImplementation(() => {
        listener = undefined;
    });

    vi.mocked(playerData.getState)
        .mockImplementation(() => currentState);

    vi.mocked(playerData.subscribe)
        .mockImplementation(callback => {
            listener = callback;

            return unsubscribe;
        });

    vi.mocked(playerData.refresh)
        .mockResolvedValue(undefined);

    vi.mocked(playerData.clear)
        .mockImplementation(() => {
            publish(idleState);
        });

    vi.mocked(apiKeyService.getKey)
        .mockReturnValue("1234567890abcdef");

    vi.mocked(apiKeyService.getRevision)
        .mockReturnValue(0);
});

afterEach(() => {
    for (const element of elements) {
        disposeComponent(element);
    }
});

describe("Live Chain", () => {
    it("renders the live chain component", () => {
        const { container } = setup();

        expect(container.textContent)
            .toContain("Live faction chain");
    });

    it("shows the initial idle status", () => {
        const { status } = setup();

        expect(status.textContent)
            .toContain("has not been loaded");
    });

    it("does not automatically request data", () => {
        setup();

        expect(playerData.refresh)
            .not.toHaveBeenCalled();
    });

    it("initially disables the use button", () => {
        const { useButton } = setup();

        expect(useButton.disabled).toBe(true);
    });

    it("requests a forced refresh", () => {
        const { refreshButton } = setup();

        refreshButton.click();

        expect(playerData.refresh)
            .toHaveBeenCalledWith({
                forceRefresh: true
            });
    });

    it("renders shared chain information", () => {
        const { value } = setup();

        publish(readyState);

        expect(value.textContent)
            .toBe("87 / 100");
    });

    it("renders previously loaded information", () => {
        currentState = readyState;

        const { value } = setup();

        expect(value.textContent)
            .toBe("87 / 100");
    });

    it("displays the retrieval timestamp", () => {
        const { updated } = setup();

        publish(readyState);

        expect(updated.textContent)
            .toContain("Last updated:");
    });

    it("enables the use button", () => {
        const { useButton } = setup();

        publish(readyState);

        expect(useButton.disabled).toBe(false);
    });

    it("passes the chain to the calculator", () => {
        const { useButton, onUseChain } =
            setup();

        publish(readyState);

        useButton.click();

        expect(onUseChain)
            .toHaveBeenCalledWith(87);
    });

    it("renders API errors", () => {
        const { status } = setup();

        publish({
            ...idleState,
            status: "error",
            error: "API unavailable."
        });

        expect(status.textContent)
            .toBe("API unavailable.");
    });

    it("handles inactive chains", () => {
        const { status, value } = setup();

        publish({
            ...readyState,
            chain: {
                fetchedAt: 100_000,
                chain: {
                    id: 0,
                    current: 0,
                    maximum: 0
                }
            }
        });

        expect(value.textContent).toBe("0 / 0");

        expect(status.textContent)
            .toBe("No current chain hits.");
    });

    it("disables refresh during loading", () => {
        const { refreshButton } = setup();

        publish({
            ...idleState,
            status: "loading"
        });

        expect(refreshButton.disabled)
            .toBe(true);

        refreshButton.click();

        expect(playerData.refresh)
            .not.toHaveBeenCalled();
    });

    it("rejects changed credentials", () => {
        const {
            useButton,
            onUseChain,
            value
        } = setup();

        publish(readyState);

        vi.mocked(apiKeyService.getKey)
            .mockReturnValue(
                "abcdef1234567890"
            );

        useButton.click();

        expect(onUseChain)
            .not.toHaveBeenCalled();

        expect(value.textContent).toBe("");

        expect(playerData.clear)
            .toHaveBeenCalledTimes(1);
    });

    it("rejects changed credential revisions", () => {
        const {
            useButton,
            onUseChain
        } = setup();

        publish(readyState);

        vi.mocked(apiKeyService.getRevision)
            .mockReturnValue(1);

        useButton.click();

        expect(onUseChain)
            .not.toHaveBeenCalled();
    });

    it("clears displayed information", () => {
        const { value, useButton } = setup();

        publish(readyState);

        publish(idleState);

        expect(value.textContent).toBe("");

        expect(useButton.disabled).toBe(true);
    });

    it("unsubscribes when disposed", () => {
        const { container } = setup();

        disposeComponent(container);

        expect(unsubscribe)
            .toHaveBeenCalledTimes(1);
    });

    it("rejects unsupported chain values", () => {
        const { useButton } = setup();

        publish({
            ...readyState,
            chain: {
                fetchedAt: 100_000,
                chain: {
                    id: 123,
                    current: 100_001,
                    maximum: 100_001
                }
            }
        });

        expect(useButton.disabled).toBe(true);
    });

    it("retains chain information during refresh", () => {
    const { value, useButton, status } = setup();

    publish(readyState);

    publish({
        ...readyState,
        status: "loading"
    });

    expect(value.textContent)
        .toBe("87 / 100");

    expect(useButton.disabled)
        .toBe(true);

    expect(status.textContent)
        .toBe("Updating live chain...");
});

it("prevents retained stale chain values being used", () => {
    const {
        value,
        useButton,
        onUseChain,
        status
    } = setup();

    publish({
        ...readyState,
        chainStale: true,
        origin: "live",
        error: "Temporary API failure."
    });

    expect(value.textContent)
        .toBe("87 / 100");

    expect(useButton.disabled)
        .toBe(true);

    expect(status.textContent)
        .toContain("Chain may be out of date.");

    useButton.click();

    expect(onUseChain)
        .not.toHaveBeenCalled();
});

it("prevents cached chain values being used", () => {
    const { useButton, onUseChain, status } =
        setup();

    publish({
        ...readyState,
        origin: "cache"
    });

    expect(useButton.disabled)
        .toBe(true);

    expect(status.textContent)
        .toBe("Cached chain — awaiting live refresh.");

    useButton.click();

    expect(onUseChain)
        .not.toHaveBeenCalled();
});

it("allows fresh chain data when resource retrieval fails", () => {
    const { useButton, onUseChain } = setup();

    publish({
        ...readyState,
        origin: "live",
        error: "Resources unavailable."
    });

    expect(useButton.disabled)
        .toBe(false);

    useButton.click();

    expect(onUseChain)
        .toHaveBeenCalledWith(87);
});

it("re-enables calculator input after successful retrieval", () => {
    const { useButton, onUseChain } = setup();

    publish({
        ...readyState,
        chainStale: true
    });

    expect(useButton.disabled)
        .toBe(true);

    publish({
        ...readyState,
        origin: "live"
    });

    expect(useButton.disabled)
        .toBe(false);

    useButton.click();

    expect(onUseChain)
        .toHaveBeenCalledWith(87);
});
});