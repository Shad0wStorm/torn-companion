// @vitest-environment jsdom

import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach
} from "vitest";

import { PlayerDataService } from
    "../src/core/player/player-data-service";

import { createPlayerOverview } from
    "../src/ui/components/player-overview";

import { disposeComponent } from
    "../src/ui/components/component-lifecycle";

import { playerData } from
    "../src/core/player/player-data";

import { playerDashboardTool } from
    "../src/ui/tools/player-dashboard-tool";

import { ApiError } from
    "../src/core/api/api-error";

import { requireElement } from
    "../src/utils/dom";

const source = vi.hoisted(() => ({
    getPlayerBars: vi.fn(),
    getPlayerChain: vi.fn()
}));

vi.mock(
    "../src/core/player/player-data",
    async () => {
        const { PlayerDataService } =
            await import(
                "../src/core/player/player-data-service"
            );

        return {
            playerData:
                new PlayerDataService(source)
        };
    }
);

const barsSnapshot = {
    fetchedAt: 100_000,

    bars: {
        energy: {
            current: 85,
            maximum: 150
        },

        nerve: {
            current: 42,
            maximum: 60
        },

        happy: {
            current: 4200,
            maximum: 4500
        },

        life: {
            current: 3200,
            maximum: 3200
        }
    }
};

const chainSnapshot = {
    fetchedAt: 100_000,

    chain: {
        id: 123,
        current: 87,
        maximum: 100
    }
};

let elements: HTMLElement[];

function setup() {
    const container =
        createPlayerOverview();

    elements.push(container);

    return {
        container,

        status: requireElement<HTMLElement>(
            container,
            "[data-overview-status]"
        ),

        resources: requireElement<HTMLElement>(
            container,
            "[data-overview-resources]"
        ),

        chain: requireElement<HTMLElement>(
            container,
            "[data-overview-chain]"
        ),

        chainValue: requireElement<HTMLElement>(
            container,
            "[data-overview-chain-value]"
        ),

        milestone: requireElement<HTMLElement>(
            container,
            "[data-overview-chain-milestone]"
        ),

        progress:
            requireElement<HTMLProgressElement>(
                container,
                "[data-overview-chain-progress]"
            ),

        updated: requireElement<HTMLElement>(
            container,
            "[data-overview-updated]"
        ),

        refreshButton:
            requireElement<HTMLButtonElement>(
                container,
                '[data-action="refresh-overview"]'
            )
    };
}

beforeEach(() => {
    vi.resetAllMocks();

    playerData.clear();

    elements = [];

    source.getPlayerBars
        .mockResolvedValue(barsSnapshot);

    source.getPlayerChain
        .mockResolvedValue(chainSnapshot);
});

afterEach(() => {
    for (const element of elements) {
        disposeComponent(element);

        element.remove();
    }

    playerData.clear();
});

describe("Player Overview", () => {
    it("uses the shared player data service", () => {
        expect(playerData)
            .toBeInstanceOf(PlayerDataService);
    });

    it("renders the overview heading", () => {
        const { container } = setup();

        expect(container.textContent)
            .toContain("Player Overview");
    });

    it("displays the initial idle state", () => {
        const { status } = setup();

        expect(status.textContent)
            .toContain("Refresh to load");
    });

    it("does not automatically retrieve data", () => {
        setup();

        expect(source.getPlayerBars)
            .not.toHaveBeenCalled();

        expect(source.getPlayerChain)
            .not.toHaveBeenCalled();
    });

    it("initially hides the chain", () => {
        const { chain } = setup();

        expect(chain.hidden).toBe(true);
    });

    it("renders all four player resources", async () => {
        const { resources } = setup();

        await playerData.refresh();

        expect(
            resources.querySelectorAll(
                '[role="progressbar"]'
            )
        ).toHaveLength(4);

        expect(resources.textContent)
            .toContain("Energy");

        expect(resources.textContent)
            .toContain("Nerve");

        expect(resources.textContent)
            .toContain("Happy");

        expect(resources.textContent)
            .toContain("Life");
    });

    it("renders the current chain", async () => {
        const { chain, chainValue } = setup();

        await playerData.refresh();

        expect(chain.hidden).toBe(false);

        expect(chainValue.textContent)
            .toBe("87 / 100");
    });

    it("calculates the next milestone", async () => {
        const { milestone, progress } = setup();

        await playerData.refresh();

        expect(milestone.textContent)
            .toBe("13 hits until next milestone");

        expect(progress.value)
            .toBe(87);
    });

    it("handles inactive chains", async () => {
        source.getPlayerChain
            .mockResolvedValueOnce({
                fetchedAt: 100_000,

                chain: {
                    id: 0,
                    current: 0,
                    maximum: 0
                }
            });

        const { milestone, progress } = setup();

        await playerData.refresh();

        expect(milestone.textContent)
            .toBe("No current chain hits.");

        expect(progress.hidden).toBe(true);
    });

    it("handles maximum chains", async () => {
        source.getPlayerChain
            .mockResolvedValueOnce({
                fetchedAt: 100_000,

                chain: {
                    id: 123,
                    current: 100_000,
                    maximum: 100_000
                }
            });

        const { milestone, progress } = setup();

        await playerData.refresh();

        expect(milestone.textContent)
            .toBe("Maximum chain reached.");

        expect(progress.value).toBe(100);
    });

    it("handles unsupported chain values", async () => {
        source.getPlayerChain
            .mockResolvedValueOnce({
                fetchedAt: 100_000,

                chain: {
                    id: 123,
                    current: 100_001,
                    maximum: 100_001
                }
            });

        const { milestone, progress } = setup();

        await playerData.refresh();

        expect(milestone.textContent)
            .toBe("Milestone calculation unavailable.");

        expect(progress.hidden).toBe(true);
    });

    it("displays the retrieval timestamp", async () => {
        const { updated } = setup();

        await playerData.refresh();

        expect(updated.textContent)
            .toContain("Last updated:");
    });

    it("supports missing chain information", async () => {
        source.getPlayerChain
            .mockRejectedValueOnce(
                new ApiError("Chain unavailable.")
            );

        const {
            status,
            resources,
            chain
        } = setup();

        await playerData.refresh();

        expect(status.textContent)
            .toBe("Chain unavailable. Displayed information may be out of date.");

        expect(resources.textContent)
            .toContain("Energy");

        expect(chain.hidden).toBe(true);
    });

    it("supports missing resource information", async () => {
        source.getPlayerBars
            .mockRejectedValueOnce(
                new ApiError("Resources unavailable.")
            );

        const {
            status,
            resources,
            chainValue
        } = setup();

        await playerData.refresh();

        expect(status.textContent)
            .toBe("Resources unavailable. Displayed information may be out of date.");

        expect(resources.children)
            .toHaveLength(0);

        expect(chainValue.textContent)
            .toBe("87 / 100");
    });

    it("handles complete API failure", async () => {
        source.getPlayerBars
            .mockRejectedValueOnce(
                new ApiError("API unavailable.")
            );

        source.getPlayerChain
            .mockRejectedValueOnce(
                new ApiError("API unavailable.")
            );

        const { status, chain } = setup();

        await playerData.refresh();

        expect(status.textContent)
            .toBe("API unavailable.");

        expect(chain.hidden).toBe(true);
    });

    it("disables refresh while loading", async () => {
        const { refreshButton } = setup();

        const request = playerData.refresh();

        expect(refreshButton.disabled)
            .toBe(true);

        await request;

        expect(refreshButton.disabled)
            .toBe(false);
    });

    it("refreshes from the overview button", async () => {
        const { refreshButton } = setup();

        refreshButton.click();

        await vi.waitFor(() => {
            expect(playerData.getState().status)
                .toBe("ready");
        });

        expect(source.getPlayerBars)
            .toHaveBeenCalledWith({
                forceRefresh: true
            });
    });

    it("renders previously retrieved information", async () => {
        await playerData.refresh();

        const { chainValue } = setup();

        expect(chainValue.textContent)
            .toBe("87 / 100");

        expect(source.getPlayerBars)
            .toHaveBeenCalledTimes(1);
    });

    it("clears displayed player information", async () => {
        const {
            resources,
            chain,
            updated
        } = setup();

        await playerData.refresh();

        playerData.clear();

        expect(resources.children)
            .toHaveLength(0);

        expect(chain.hidden).toBe(true);

        expect(updated.textContent).toBe("");
    });

    it("shares player information with the dashboard", async () => {
        const { resources } = setup();

        const dashboard =
            playerDashboardTool.render();

        elements.push(dashboard);

        await playerData.refresh();

        expect(resources.textContent)
            .toContain("Energy");

        expect(
            dashboard.querySelectorAll(
                '[role="progressbar"]'
            )
        ).toHaveLength(4);

        expect(source.getPlayerBars)
            .toHaveBeenCalledTimes(1);
    });

    it("updates the overview from the dashboard", async () => {
        const { chainValue } = setup();

        const dashboard =
            playerDashboardTool.render();

        elements.push(dashboard);

        const button =
            requireElement<HTMLButtonElement>(
                dashboard,
                '[data-action="refresh-player"]'
            );

        button.click();

        await vi.waitFor(() => {
            expect(chainValue.textContent)
                .toBe("87 / 100");
        });
    });

    it("stops receiving updates after disposal", async () => {
        const { container, chainValue } = setup();

        await playerData.refresh();

        disposeComponent(container);

        source.getPlayerChain
            .mockResolvedValueOnce({
                fetchedAt: 200_000,

                chain: {
                    id: 123,
                    current: 95,
                    maximum: 100
                }
            });

        await playerData.refresh();

        expect(chainValue.textContent)
            .toBe("87 / 100");
    });
});

describe("Compact player overview presentation", () => {
    it("renders all four resources in compact mode", async () => {
        const { resources } = setup();

        await playerData.refresh();

        const headings =
            resources.querySelectorAll(
                ".tc-resource-heading"
            );

        expect(headings).toHaveLength(4);

        for (const heading of headings) {
            expect(heading.textContent)
                .toMatch(/\(\d+(?:\.\d+)?%\)/);
        }

        expect(resources.textContent)
            .not.toContain("% full");
    });

    it("displays the energy percentage inline", async () => {
        const { resources } = setup();

        await playerData.refresh();

        expect(resources.textContent)
            .toContain("85 / 150 (56.7%)");
    });

    it("preserves the detailed dashboard presentation", async () => {
        const { resources } = setup();

        const dashboard =
            playerDashboardTool.render();

        elements.push(dashboard);

        await playerData.refresh();

        expect(resources.textContent)
            .toContain("85 / 150 (56.7%)");

        expect(dashboard.textContent)
            .toContain("56.7% full");

        expect(dashboard.textContent)
            .not.toContain("85 / 150 (56.7%)");
    });

    it("provides an accessible refresh control", () => {
        const { refreshButton } = setup();

        expect(refreshButton.getAttribute(
            "aria-label"
        )).toBe("Refresh player data");

        expect(refreshButton.title)
            .toBe("Refresh player data");
    });

    it("places the refresh control in the overview header", () => {
        const { refreshButton } = setup();

        expect(
            refreshButton.closest(
                ".tc-overview-header"
            )
        ).not.toBeNull();
    });

    it("preserves refresh accessibility while loading", async () => {
        const { refreshButton } = setup();

        const request = playerData.refresh();

        expect(refreshButton.disabled)
            .toBe(true);

        expect(refreshButton.getAttribute(
            "aria-label"
        )).toBe("Refresh player data");

        await request;

        expect(refreshButton.disabled)
            .toBe(false);

        expect(refreshButton.getAttribute(
            "aria-label"
        )).toBe("Refresh player data");
    });

    it("retains the compact presentation following another refresh", async () => {
        const { resources } = setup();

        await playerData.refresh();

        source.getPlayerBars
            .mockResolvedValueOnce({
                ...barsSnapshot,

                bars: {
                    ...barsSnapshot.bars,

                    energy: {
                        current: 90,
                        maximum: 150
                    }
                }
            });

        await playerData.refresh();

        expect(resources.textContent)
            .toContain("90 / 150 (60.0%)");

        expect(resources.textContent)
            .not.toContain("85 / 150 (56.7%)");

        expect(resources.textContent)
            .not.toContain("% full");
    });
});