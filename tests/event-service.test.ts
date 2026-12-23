import { describe, it, expect, vi } from "vitest";
import { EventService } from "../src/core/events/event-service";

describe("EventService", () => {
    it("starts without listeners", () => {
        const service = new EventService<string>();

        expect(service.listenerCount).toBe(0);
    });

    it("registers a listener", () => {
        const service = new EventService<string>();

        service.subscribe(vi.fn());

        expect(service.listenerCount).toBe(1);
    });

    it("delivers an event to a listener", () => {
        const service = new EventService<string>();
        const listener = vi.fn();

        service.subscribe(listener);
        service.emit("updated");

        expect(listener).toHaveBeenCalledWith("updated");
    });

    it("delivers events to multiple listeners", () => {
        const service = new EventService<string>();

        const first = vi.fn();
        const second = vi.fn();

        service.subscribe(first);
        service.subscribe(second);

        service.emit("updated");

        expect(first).toHaveBeenCalledWith("updated");
        expect(second).toHaveBeenCalledWith("updated");
    });

    it("supports unsubscribing", () => {
        const service = new EventService<string>();
        const listener = vi.fn();

        const unsubscribe =
            service.subscribe(listener);

        unsubscribe();

        service.emit("updated");

        expect(listener).not.toHaveBeenCalled();
        expect(service.listenerCount).toBe(0);
    });

    it("does not register duplicate listeners", () => {
        const service = new EventService<string>();
        const listener = vi.fn();

        service.subscribe(listener);
        service.subscribe(listener);

        service.emit("updated");

        expect(listener).toHaveBeenCalledTimes(1);
    });

    it("clears all listeners", () => {
        const service = new EventService<string>();
        const listener = vi.fn();

        service.subscribe(listener);
        service.clear();
        service.emit("updated");

        expect(service.listenerCount).toBe(0);
        expect(listener).not.toHaveBeenCalled();
    });

    it("allows events without listeners", () => {
        const service = new EventService<string>();

        expect(() => {
            service.emit("updated");
        }).not.toThrow();
    });

    it("continues when a listener throws", () => {
        const service = new EventService<string>();
        const listener = vi.fn();

        const consoleSpy = vi
            .spyOn(console, "error")
            .mockImplementation(() => {});

        try {
            service.subscribe(() => {
                throw new Error("Listener failed");
            });

            service.subscribe(listener);

            service.emit("updated");

            expect(listener)
                .toHaveBeenCalledWith("updated");

            expect(consoleSpy)
                .toHaveBeenCalledTimes(1);
        } finally {
            consoleSpy.mockRestore();
        }
    });

    it("supports repeated events", () => {
        const service = new EventService<number>();
        const listener = vi.fn();

        service.subscribe(listener);

        service.emit(1);
        service.emit(2);
        service.emit(3);

        expect(listener).toHaveBeenCalledTimes(3);
        expect(listener).toHaveBeenNthCalledWith(1, 1);
        expect(listener).toHaveBeenNthCalledWith(2, 2);
        expect(listener).toHaveBeenNthCalledWith(3, 3);
    });
});