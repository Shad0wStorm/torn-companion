import {
    describe,
    it,
    expect
} from "vitest";

import {
    createCredentialFingerprint
} from "../src/core/api/credential-fingerprint";

describe("Credential fingerprint", () => {
    it("creates a SHA-256 fingerprint", async () => {
        const result =
            await createCredentialFingerprint(
                "test"
            );

        expect(result).toBe(
            "9f86d081884c7d659a2feaa0c55ad015" +
            "a3bf4f1b2b0b822cd15d6c15b0f00a08"
        );
    });

    it("returns a 64-character hexadecimal value", async () => {
        const result =
            await createCredentialFingerprint(
                "TestCredential01"
            );

        expect(result)
            .toMatch(/^[a-f0-9]{64}$/);
    });

    it("produces consistent fingerprints", async () => {
        const first =
            await createCredentialFingerprint(
                "TestCredential01"
            );

        const second =
            await createCredentialFingerprint(
                "TestCredential01"
            );

        expect(first).toBe(second);
    });

    it("distinguishes different credentials", async () => {
        const first =
            await createCredentialFingerprint(
                "TestCredential01"
            );

        const second =
            await createCredentialFingerprint(
                "TestCredential02"
            );

        expect(first).not.toBe(second);
    });

    it("does not return the original credential", async () => {
        const credential =
            "TestCredential01";

        const result =
            await createCredentialFingerprint(
                credential
            );

        expect(result)
            .not.toContain(credential);
    });
});