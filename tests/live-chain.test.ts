// @vitest-environment jsdom

import {
    describe,
    it,
    expect,
    beforeEach,
    vi
} from "vitest";

import { createLiveChain } from "../src/ui/components/live-chain";
import { tornApi } from "../src/core/api/api";
import { apiKeyService } from "../src/core/api/credentials";
import { ApiError } from "../src/core/api/api-error";
import { requireElement } from "../src/utils/dom";

vi.mock("../src/core/api/api", () => ({
    tornApi: {
        getPlayerChain: vi.fn()
    }
}));

vi.mock("../src/core/api/credentials", () => ({
    apiKeyService: {
        getKey: vi.fn()
    }
}));

const mockGetPlayerChain =
    vi.mocked(tornApi.getPlayerChain);

const mockGetKey =
    vi.mocked(apiKeyService.getKey);

const mockSnapshot = {
    chain: {
        id: 123,
        current: 87,
        maximum: 100
    },
    fetchedAt: Date.now()
};

function setup() {
    const onUseChain = vi.fn();

    const container = createLiveChain(onUseChain);

    const status = requireElement<HTMLDivElement>(
        container,
        "[data-chain-status]"
    );

    const value = requireElement<HTMLDivElement>(
        container,
        "[data-chain-value]"
    );

    const updated = requireElement<HTMLElement>(
        container,
        "[data-chain-updated]"
    );

    const refreshButton = requireElement<HTMLButtonElement>(
        container,
        '[data-action="refresh-chain"]'
    );

    const useButton = requireElement<HTMLButtonElement>(
        container,
        '[data-action="use-chain"]'
    );

    return {
        container,
        status,
        value,
        updated,
        refreshButton,
        useButton,
        onUseChain
    };
}

describe("Live chain component", () => {
    beforeEach(() => {
        vi.resetAllMocks();

        mockGetKey.mockReturnValue(
            "1234567890abcdef"
        );

        mockGetPlayerChain.mockResolvedValue(
            mockSnapshot
        );
    });

    it("renders the component", () => {
        const { container } = setup();

        expect(container.className).toBe(
            "tc-live-chain"
        );
    });

    it("renders the required status element", () => {
        const { status } = setup();

        expect(status.textContent?.trim()).toBe(
            "Live chain has not been loaded."
        );
    });

    it("does not automatically request API data", () => {
        setup();

        expect(mockGetPlayerChain)
            .not.toHaveBeenCalled();
    });

    it("disables the use button initially", () => {
        const { useButton } = setup();

        expect(useButton.disabled).toBe(true);
    });

    it("retrieves live chain data when refreshed", async () => {
        const { refreshButton, status } = setup();

        refreshButton.click();

        await vi.waitFor(() => {
            expect(status.textContent).toBe(
                "Live chain retrieved."
            );
        });

        expect(mockGetPlayerChain)
            .toHaveBeenCalledTimes(1);
    });

    it("displays the live chain values", async () => {
        const { refreshButton, value } = setup();

        refreshButton.click();

        await vi.waitFor(() => {
            expect(value.textContent).toBe(
                "87 / 100"
            );
        });
    });

    it("displays the last updated timestamp", async () => {
        const { refreshButton, updated } = setup();

        refreshButton.click();

        await vi.waitFor(() => {
            expect(updated.textContent).toContain(
                "Last updated:"
            );
        });
    });

    it("enables the use button after loading", async () => {
        const { refreshButton, useButton } = setup();

        refreshButton.click();

        await vi.waitFor(() => {
            expect(useButton.disabled).toBe(false);
        });
    });

    it("passes the current chain to the calculator", async () => {
        const {
            refreshButton,
            useButton,
            onUseChain
        } = setup();

        refreshButton.click();

        await vi.waitFor(() => {
            expect(useButton.disabled).toBe(false);
        });

        useButton.click();

        expect(onUseChain).toHaveBeenCalledWith(87);
    });

    it("handles API errors", async () => {
        mockGetPlayerChain.mockRejectedValue(
            new ApiError("API unavailable.")
        );

        const {
            refreshButton,
            status,
            useButton
        } = setup();

        refreshButton.click();

        await vi.waitFor(() => {
            expect(status.textContent).toBe(
                "API unavailable."
            );
        });

        expect(useButton.disabled).toBe(true);
        expect(refreshButton.disabled).toBe(false);
    });

    it("handles an inactive chain", async () => {
        mockGetPlayerChain.mockResolvedValue({
            ...mockSnapshot,
            chain: {
                id: 0,
                current: 0,
                maximum: 0
            }
        });

        const {
            refreshButton,
            status,
            value
        } = setup();

        refreshButton.click();

        await vi.waitFor(() => {
            expect(status.textContent).toBe(
                "No current chain hits."
            );
        });

        expect(value.textContent).toBe("0 / 0");
    });

    it("prevents duplicate requests while loading", async () => {
        const { refreshButton } = setup();

        refreshButton.click();

        expect(refreshButton.disabled).toBe(true);

        refreshButton.click();

        expect(mockGetPlayerChain)
            .toHaveBeenCalledTimes(1);

        await vi.waitFor(() => {
            expect(refreshButton.disabled).toBe(false);
        });
    });

    it("rejects previously loaded data after credentials change", async () => {
        const {
            refreshButton,
            useButton,
            onUseChain,
            status
        } = setup();

        refreshButton.click();

        await vi.waitFor(() => {
            expect(useButton.disabled).toBe(false);
        });

        mockGetKey.mockReturnValue(
            "abcdef1234567890"
        );

        useButton.click();

        expect(onUseChain).not.toHaveBeenCalled();

        expect(useButton.disabled).toBe(true);

        expect(status.textContent).toBe(
            "Live chain unavailable. Refresh again."
        );
    });
});