import {
    beforeEach,
    describe,
    expect,
    it
} from "vitest";

import {
    ResponseCache
} from "../src/core/api/cache/response-cache";

describe("Response Cache", () => {
    let now: number;
    let cache: ResponseCache<unknown>;

    beforeEach(() => {
        now = 1000;

        cache = new ResponseCache(
            () => now
        );
    });

    it("returns null for missing entries", () => {
        expect(cache.get("missing"))
            .toBeNull();
    });

    it("stores and retrieves data", () => {
        cache.set(
            "user/bars",
            { energy: 125 },
            30000
        );

        expect(cache.get("user/bars")?.data)
            .toEqual({ energy: 125 });
    });

    it("records the retrieval timestamp", () => {
        const entry = cache.set(
            "user/bars",
            {},
            30000
        );

        expect(entry.fetchedAt)
            .toBe(1000);
    });

    it("calculates the expiry timestamp", () => {
        const entry = cache.set(
            "user/bars",
            {},
            30000
        );

        expect(entry.expiresAt)
            .toBe(31000);
    });

    it("returns valid data before expiry", () => {
        cache.set("test", 123, 30000);

        now = 30999;

        expect(cache.get("test")?.data)
            .toBe(123);
    });

    it("expires data at the expiry boundary", () => {
        cache.set("test", 123, 30000);

        now = 31000;

        expect(cache.get("test"))
            .toBeNull();
    });

    it("rejects expired data", () => {
        cache.set("test", 123, 30000);

        now = 50000;

        expect(cache.get("test"))
            .toBeNull();
    });

    it("replaces existing entries", () => {
        cache.set("test", 123, 30000);

        now = 5000;

        cache.set("test", 456, 30000);

        expect(cache.get("test")?.data)
            .toBe(456);

        expect(cache.get("test")?.fetchedAt)
            .toBe(5000);
    });

    it("stores independent entries", () => {
        cache.set("first", 123, 30000);
        cache.set("second", 456, 30000);

        expect(cache.get("first")?.data)
            .toBe(123);

        expect(cache.get("second")?.data)
            .toBe(456);
    });

    it("checks whether an entry exists", () => {
        cache.set("test", 123, 30000);

        expect(cache.has("test"))
            .toBe(true);

        expect(cache.has("missing"))
            .toBe(false);
    });

    it("does not report expired entries", () => {
        cache.set("test", 123, 30000);

        now = 31000;

        expect(cache.has("test"))
            .toBe(false);
    });

    it("invalidates an individual entry", () => {
        cache.set("first", 123, 30000);
        cache.set("second", 456, 30000);

        cache.invalidate("first");

        expect(cache.get("first"))
            .toBeNull();

        expect(cache.get("second")?.data)
            .toBe(456);
    });

    it("clears all entries", () => {
        cache.set("first", 123, 30000);
        cache.set("second", 456, 30000);

        cache.clear();

        expect(cache.get("first"))
            .toBeNull();

        expect(cache.get("second"))
            .toBeNull();
    });

    it("does not extend expiry when read", () => {
        cache.set("test", 123, 30000);

        now = 20000;

        expect(cache.get("test")?.expiresAt)
            .toBe(31000);

        now = 31000;

        expect(cache.get("test"))
            .toBeNull();
    });

    it("preserves the original retrieval time", () => {
        cache.set("test", 123, 30000);

        now = 15000;

        expect(cache.get("test")?.fetchedAt)
            .toBe(1000);
    });

    it("protects stored timestamp metadata", () => {
        const entry =
            cache.set("test", 123, 30000);

        entry.expiresAt = 999999;

        expect(cache.get("test")?.expiresAt)
            .toBe(31000);
    });

    it.each([
        0,
        -1,
        NaN,
        Infinity
    ])("rejects invalid cache duration %s", ttl => {
        expect(() =>
            cache.set("test", 123, ttl)
        ).toThrow(
            "Invalid cache duration."
        );
    });
});