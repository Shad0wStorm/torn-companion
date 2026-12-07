import { describe, it, expect, vi } from "vitest";
import { ApiKeyService } from "../src/core/api/api-key-service";
import type { StorageAdapter } from "../src/core/storage/storage-service";

const FIRST_KEY = "1234567890abcdef";
const SECOND_KEY = "abcdef1234567890";

function setup() {
    const values = new Map<string, string>();

    const storage: StorageAdapter = {
        getItem: key => values.get(key) ?? null,

        setItem: (key, value) => {
            values.set(key, value);
        },

        removeItem: key => {
            values.delete(key);
        }
    };

    const service = new ApiKeyService(storage);
    const listener = vi.fn();

    service.subscribe(listener);

    return { service, listener, storage };
}

describe("Credential change events", () => {
    it("starts at revision zero", () => {
        const { service } = setup();

        expect(service.getRevision()).toBe(0);
    });

    it("emits an event when a key is saved", () => {
        const { service, listener } = setup();

        service.saveKey(FIRST_KEY);

        expect(listener).toHaveBeenCalledWith({
            type: "credentials-changed",
            reason: "saved",
            timestamp: expect.any(Number)
        });
    });

    it("increments the revision when saving a key", () => {
        const { service } = setup();

        service.saveKey(FIRST_KEY);

        expect(service.getRevision()).toBe(1);
    });

    it("detects replacement credentials", () => {
        const { service, listener } = setup();

        service.saveKey(FIRST_KEY);
        service.saveKey(SECOND_KEY);

        expect(listener).toHaveBeenCalledTimes(2);
        expect(service.getRevision()).toBe(2);
    });

    it("ignores saving an identical key", () => {
        const { service, listener } = setup();

        service.saveKey(FIRST_KEY);
        service.saveKey(FIRST_KEY);

        expect(listener).toHaveBeenCalledTimes(1);
        expect(service.getRevision()).toBe(1);
    });

    it("does not emit events for invalid keys", () => {
        const { service, listener } = setup();

        service.saveKey("invalid");

        expect(listener).not.toHaveBeenCalled();
        expect(service.getRevision()).toBe(0);
    });

    it("emits an event when credentials are removed", () => {
        const { service, listener } = setup();

        service.saveKey(FIRST_KEY);
        listener.mockClear();

        service.removeKey();

        expect(listener).toHaveBeenCalledWith({
            type: "credentials-changed",
            reason: "removed",
            timestamp: expect.any(Number)
        });
    });

    it("increments the revision when removing credentials", () => {
        const { service } = setup();

        service.saveKey(FIRST_KEY);
        service.removeKey();

        expect(service.getRevision()).toBe(2);
    });

    it("detects removing and restoring the same key", () => {
        const { service } = setup();

        service.saveKey(FIRST_KEY);

        const originalRevision =
            service.getRevision();

        service.removeKey();
        service.saveKey(FIRST_KEY);

        expect(service.getKey()).toBe(FIRST_KEY);

        expect(service.getRevision())
            .toBeGreaterThan(originalRevision);
    });

    it("does not expose credentials in events", () => {
        const { service, listener } = setup();

        service.saveKey(FIRST_KEY);

        const event = listener.mock.calls[0][0];

        expect(JSON.stringify(event))
            .not.toContain(FIRST_KEY);
    });

    it("does not emit events when storage fails", () => {
        const { service, listener, storage } = setup();

        vi.spyOn(storage, "setItem")
            .mockImplementation(() => {
                throw new Error("Storage unavailable");
            });

        expect(service.saveKey(FIRST_KEY)).toBe(false);
        expect(listener).not.toHaveBeenCalled();
        expect(service.getRevision()).toBe(0);
    });

    it("supports unsubscribing from credential events", () => {
        const { service } = setup();
        const listener = vi.fn();

        const unsubscribe =
            service.subscribe(listener);

        unsubscribe();

        service.saveKey(FIRST_KEY);

        expect(listener).not.toHaveBeenCalled();
    });
});