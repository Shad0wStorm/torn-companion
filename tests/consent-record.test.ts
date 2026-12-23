import {
    describe,
    it,
    expect
} from "vitest";

import {
    isAutomaticConsentRecord,
    isPlayerCacheConsentRecord
} from "../src/core/api/consent-record";

import {
    TEST_FINGERPRINT,
    TEST_CONSENT_GRANT_ID,
    OTHER_CONSENT_GRANT_ID
} from "./fixtures/player-snapshot";

function createAutomaticConsent() {
    return {
        credentialFingerprint:
            TEST_FINGERPRINT,

        grantId:
            TEST_CONSENT_GRANT_ID
    };
}

function createPlayerCacheConsent() {
    return {
        credentialFingerprint:
            TEST_FINGERPRINT,

        grantId:
            OTHER_CONSENT_GRANT_ID,

        automaticGrantId:
            TEST_CONSENT_GRANT_ID
    };
}

describe("Automatic consent record validation", () => {
    it("accepts a valid automatic consent record", () => {
        expect(
            isAutomaticConsentRecord(
                createAutomaticConsent()
            )
        ).toBe(true);
    });

    it.each([
        null,
        undefined,
        true,
        false,
        123,
        "",
        [],
        {},
        TEST_FINGERPRINT
    ])(
        "rejects invalid or legacy consent records: %j",
        value => {
            expect(
                isAutomaticConsentRecord(value)
            ).toBe(false);
        }
    );

    it.each([
        null,
        undefined,
        "",
        "invalid",
        "a".repeat(63),
        "a".repeat(65),
        "g".repeat(64),
        "A".repeat(64)
    ])(
        "rejects invalid credential fingerprints: %j",
        credentialFingerprint => {
            expect(
                isAutomaticConsentRecord({
                    ...createAutomaticConsent(),
                    credentialFingerprint
                })
            ).toBe(false);
        }
    );

    it.each([
        null,
        undefined,
        "",
        123,
        {},
        "invalid-grant"
    ])(
        "rejects invalid automatic grant identifiers: %j",
        grantId => {
            expect(
                isAutomaticConsentRecord({
                    ...createAutomaticConsent(),
                    grantId
                })
            ).toBe(false);
        }
    );
});

describe("Player cache consent record validation", () => {
    it("accepts a valid player cache consent record", () => {
        expect(
            isPlayerCacheConsentRecord(
                createPlayerCacheConsent()
            )
        ).toBe(true);
    });

    it("rejects legacy fingerprint-only consent", () => {
        expect(
            isPlayerCacheConsentRecord(
                TEST_FINGERPRINT
            )
        ).toBe(false);
    });

    it("rejects automatic consent without a parent grant", () => {
        expect(
            isPlayerCacheConsentRecord(
                createAutomaticConsent()
            )
        ).toBe(false);
    });

    it("rejects an invalid credential fingerprint", () => {
        expect(
            isPlayerCacheConsentRecord({
                ...createPlayerCacheConsent(),

                credentialFingerprint:
                    "invalid"
            })
        ).toBe(false);
    });

    it("rejects an invalid cache grant", () => {
        expect(
            isPlayerCacheConsentRecord({
                ...createPlayerCacheConsent(),

                grantId:
                    "invalid"
            })
        ).toBe(false);
    });

    it.each([
        null,
        undefined,
        "",
        123,
        {},
        "invalid-grant"
    ])(
        "rejects invalid parent grant identifiers: %j",
        automaticGrantId => {
            expect(
                isPlayerCacheConsentRecord({
                    ...createPlayerCacheConsent(),
                    automaticGrantId
                })
            ).toBe(false);
        }
    );
});