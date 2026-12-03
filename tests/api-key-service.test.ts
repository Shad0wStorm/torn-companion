import {
    describe,
    expect,
    it,
    beforeEach
} from "vitest";

import {
    ApiKeyService,
    isValidApiKeyFormat
} from "../src/core/api/api-key-service";

describe("API Key Service", () => {
    const testKey = "1234567890abcdef";

    let data: Map<string, string>;
    let service: ApiKeyService;

    beforeEach(() => {
        data = new Map<string, string>();

        service = new ApiKeyService({
            getItem: key => data.get(key) ?? null,

            setItem: (key, value) => {
                data.set(key, value);
            },

            removeItem: key => {
                data.delete(key);
            }
        });
    });

    it("accepts a valid key format", () => {
        expect(isValidApiKeyFormat(testKey))
            .toBe(true);
    });

    it.each([
        "",
        "123",
        "1234567890abcdef1",
        "1234567890abcde!",
        null,
        1234567890123456
    ])("rejects an invalid key: %s", value => {
        expect(isValidApiKeyFormat(value))
            .toBe(false);
    });

    it("returns null when no key exists", () => {
        expect(service.getKey()).toBeNull();
    });

    it("reports whether a key exists", () => {
        expect(service.hasKey()).toBe(false);

        service.saveKey(testKey);

        expect(service.hasKey()).toBe(true);
    });

    it("saves and retrieves a key", () => {
        expect(service.saveKey(testKey)).toBe(true);

        expect(service.getKey()).toBe(testKey);
    });

    it("trims surrounding whitespace", () => {
        expect(
            service.saveKey(` ${testKey} `)
        ).toBe(true);

        expect(service.getKey()).toBe(testKey);
    });

    it("rejects invalid keys without replacing the saved key", () => {
        service.saveKey(testKey);

        expect(service.saveKey("invalid"))
            .toBe(false);

        expect(service.getKey()).toBe(testKey);
    });

    it("replaces an existing key", () => {
        service.saveKey(testKey);

        const replacement = "abcdef1234567890";

        service.saveKey(replacement);

        expect(service.getKey()).toBe(replacement);
    });

    it("removes a saved key", () => {
        service.saveKey(testKey);

        expect(service.removeKey()).toBe(true);
        expect(service.getKey()).toBeNull();
    });

    it("handles invalid stored credentials", () => {
        data.set(
            "torn-companion:api-key",
            "invalid"
        );

        expect(service.getKey()).toBeNull();
    });

    it("handles storage write failures", () => {
        const unavailable = new ApiKeyService({
            getItem: () => null,

            setItem: () => {
                throw new Error("Storage unavailable");
            },

            removeItem: () => {}
        });

        expect(unavailable.saveKey(testKey))
            .toBe(false);
    });

    it("handles storage removal failures", () => {
        const unavailable = new ApiKeyService({
            getItem: () => null,

            setItem: () => {},

            removeItem: () => {
                throw new Error("Storage unavailable");
            }
        });

        expect(unavailable.removeKey())
            .toBe(false);
    });
});