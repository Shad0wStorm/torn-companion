import {
    describe,
    expect,
    it,
    beforeEach
} from "vitest";

import {
    StorageService,
    type StorageAdapter
} from "../src/core/storage/storage-service";

describe("Storage Service", () => {
    let data: Map<string, string>;
    let storage: StorageService;

    function isString(
        value: unknown
    ): value is string {
        return typeof value === "string";
    }

    function isNumber(
        value: unknown
    ): value is number {
        return typeof value === "number";
    }

    beforeEach(() => {
        data = new Map<string, string>();

        const adapter: StorageAdapter = {
            getItem: key => data.get(key) ?? null,

            setItem: (key, value) => {
                data.set(key, value);
            },

            removeItem: key => {
                data.delete(key);
            }
        };

        storage = new StorageService(adapter);
    });

    it("returns a fallback for missing data", () => {
        expect(
            storage.get("missing", "default", isString)
        ).toBe("default");
    });

    it("stores and retrieves a string", () => {
        storage.set("name", "Torn Companion");

        expect(
            storage.get("name", "", isString)
        ).toBe("Torn Companion");
    });

    it("stores and retrieves a number", () => {
        storage.set("quantity", 29);

        expect(
            storage.get("quantity", 0, isNumber)
        ).toBe(29);
    });

    it("prefixes storage keys", () => {
        storage.set("test", "value");

        expect(
            data.has("torn-companion:test")
        ).toBe(true);
    });

    it("removes stored data", () => {
        storage.set("test", "value");

        expect(storage.remove("test")).toBe(true);

        expect(
            storage.get("test", "fallback", isString)
        ).toBe("fallback");
    });

    it("handles corrupted JSON", () => {
        data.set(
            "torn-companion:broken",
            "{invalid-json"
        );

        expect(
            storage.get("broken", "fallback", isString)
        ).toBe("fallback");
    });

    it("rejects unexpected data types", () => {
        storage.set("quantity", "not a number");

        expect(
            storage.get("quantity", 0, isNumber)
        ).toBe(0);
    });

    it("preserves empty strings", () => {
        storage.set("input", "");

        expect(
            storage.get("input", "default", isString)
        ).toBe("");
    });

    it("preserves zero values", () => {
        storage.set("input", 0);

        expect(
            storage.get("input", 10, isNumber)
        ).toBe(0);
    });

    it("handles unavailable storage", () => {
        const unavailable = new StorageService({
            getItem: () => {
                throw new Error("Storage unavailable");
            },

            setItem: () => {
                throw new Error("Storage unavailable");
            },

            removeItem: () => {
                throw new Error("Storage unavailable");
            }
        });

        expect(
            unavailable.get("test", "fallback", isString)
        ).toBe("fallback");

        expect(
            unavailable.set("test", "value")
        ).toBe(false);

        expect(
            unavailable.remove("test")
        ).toBe(false);
    });
});