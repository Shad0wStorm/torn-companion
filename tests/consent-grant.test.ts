import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import {
    createConsentGrantId,
    isConsentGrantId
} from "../src/core/api/consent-grant";

import {
    TEST_CONSENT_GRANT_ID
} from "./fixtures/player-snapshot";

describe("Consent grant", () => {
    it("accepts valid version 4 identifiers", () => {
        expect(
            isConsentGrantId(
                TEST_CONSENT_GRANT_ID
            )
        ).toBe(true);
    });

    it("generates a valid consent grant", () => {
        expect(
            isConsentGrantId(
                createConsentGrantId()
            )
        ).toBe(true);
    });

    it("generates distinct consent grants", () => {
        const first = createConsentGrantId();

        const second = createConsentGrantId();

        expect(first).not.toBe(second);
    });

    it.each([
        null,
        undefined,
        "",
        123,
        {},
        "invalid-grant",
        "a".repeat(64),
        "11111111-1111-1111-8111-111111111111",
        "11111111-1111-4111-1111-111111111111"
    ])(
        "rejects invalid consent identifiers: %s",
        value => {
            expect(
                isConsentGrantId(value)
            ).toBe(false);
        }
    );

    it("rejects malformed generated identifiers", () => {
        const randomUUID = vi.spyOn(
            crypto,
            "randomUUID"
        ).mockReturnValue(
            "invalid-grant" as ReturnType<
                typeof crypto.randomUUID
            >
        );

        try {
            expect(
                () => createConsentGrantId()
            ).toThrow(
                "Unable to create a valid consent grant."
            );
        } finally {
            randomUUID.mockRestore();
        }
    });

    it("fails safely when grant generation fails", () => {
        const randomUUID = vi.spyOn(
            crypto,
            "randomUUID"
        ).mockImplementation(() => {
            throw new Error(
                "Crypto unavailable"
            );
        });

        try {
            expect(
                () => createConsentGrantId()
            ).toThrow("Crypto unavailable");
        } finally {
            randomUUID.mockRestore();
        }
    });
});