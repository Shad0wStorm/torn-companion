import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import {
    RequestCoordinator
} from "../src/core/api/request-coordinator";

describe("RequestCoordinator", () => {
    it("starts without pending requests", () => {
        const coordinator =
            new RequestCoordinator<number>();

        expect(coordinator.size).toBe(0);
    });

    it("executes a request", async () => {
        const coordinator =
            new RequestCoordinator<number>();

        const request = vi.fn(async () => 42);

        const result = await coordinator.execute(
            "player",
            request
        );

        expect(result).toBe(42);
        expect(request).toHaveBeenCalledTimes(1);
    });

    it("tracks pending requests", async () => {
        const coordinator =
            new RequestCoordinator<number>();

        const pending = coordinator.execute(
            "player",
            async () => 42
        );

        expect(coordinator.has("player")).toBe(true);
        expect(coordinator.size).toBe(1);

        await pending;
    });

    it("shares simultaneous requests", async () => {
        const coordinator =
            new RequestCoordinator<number>();

        const request = vi.fn(async () => 42);

        const first = coordinator.execute(
            "player",
            request
        );

        const second = coordinator.execute(
            "player",
            request
        );

        expect(first).toBe(second);

        const results = await Promise.all([
            first,
            second
        ]);

        expect(results).toEqual([42, 42]);

        expect(request).toHaveBeenCalledTimes(1);
    });

    it("keeps different request keys independent", async () => {
        const coordinator =
            new RequestCoordinator<number>();

        const firstRequest = vi.fn(async () => 10);
        const secondRequest = vi.fn(async () => 20);

        const results = await Promise.all([
            coordinator.execute(
                "player",
                firstRequest
            ),
            coordinator.execute(
                "faction",
                secondRequest
            )
        ]);

        expect(results).toEqual([10, 20]);

        expect(firstRequest).toHaveBeenCalledTimes(1);
        expect(secondRequest).toHaveBeenCalledTimes(1);
    });

    it("removes completed requests", async () => {
        const coordinator =
            new RequestCoordinator<number>();

        await coordinator.execute(
            "player",
            async () => 42
        );

        expect(coordinator.has("player")).toBe(false);
        expect(coordinator.size).toBe(0);
    });

    it("allows a new request after completion", async () => {
        const coordinator =
            new RequestCoordinator<number>();

        const request = vi.fn(async () => 42);

        await coordinator.execute("player", request);
        await coordinator.execute("player", request);

        expect(request).toHaveBeenCalledTimes(2);
    });

    it("propagates request errors", async () => {
        const coordinator =
            new RequestCoordinator<number>();

        await expect(
            coordinator.execute("player", async () => {
                throw new Error("API unavailable");
            })
        ).rejects.toThrow("API unavailable");
    });

    it("removes failed requests", async () => {
        const coordinator =
            new RequestCoordinator<number>();

        await expect(
            coordinator.execute("player", async () => {
                throw new Error("API unavailable");
            })
        ).rejects.toThrow();

        expect(coordinator.has("player")).toBe(false);
        expect(coordinator.size).toBe(0);
    });

    it("allows retrying failed requests", async () => {
        const coordinator =
            new RequestCoordinator<number>();

        await expect(
            coordinator.execute("player", async () => {
                throw new Error("API unavailable");
            })
        ).rejects.toThrow();

        const result = await coordinator.execute(
            "player",
            async () => 42
        );

        expect(result).toBe(42);
    });

    it("clears tracked requests", async () => {
        const coordinator =
            new RequestCoordinator<number>();

        const pending = coordinator.execute(
            "player",
            async () => 42
        );

        coordinator.clear();

        expect(coordinator.size).toBe(0);

        await pending;
    });

    it("does not remove a newer request when an older request completes", async () => {
        const coordinator =
            new RequestCoordinator<number>();

        let resolveFirst!: (value: number) => void;
        let resolveSecond!: (value: number) => void;

        const firstResponse = new Promise<number>(
            resolve => {
                resolveFirst = resolve;
            }
        );

        const secondResponse = new Promise<number>(
            resolve => {
                resolveSecond = resolve;
            }
        );

        const first = coordinator.execute(
            "player",
            () => firstResponse
        );

        coordinator.clear();

        const second = coordinator.execute(
            "player",
            () => secondResponse
        );

        resolveFirst(10);

        await first;

        expect(coordinator.has("player")).toBe(true);

        resolveSecond(20);

        expect(await second).toBe(20);
        expect(coordinator.size).toBe(0);
    });
});