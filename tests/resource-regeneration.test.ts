import {
    describe,
    it,
    expect
} from "vitest";

import type { PlayerResource } from
    "../src/types/torn-api";

import { calculateResourceRegeneration } from
    "../src/modules/calculators/resource-regeneration";

const fetchedAt = 100000;

function createResource(
    overrides: Partial<PlayerResource> = {}
): PlayerResource {
    return {
        current: 19,
        maximum: 61,

        regeneration: {
            increment: 1,
            intervalSeconds: 300,
            nextTickSeconds: 271,
            fullTimeSeconds: 12571
        },

        ...overrides
    };
}

describe("Resource regeneration", () => {
    it("calculates regeneration targets", () => {
        expect(
            calculateResourceRegeneration(
                createResource(),
                fetchedAt
            )
        ).toEqual({
            status: "regenerating",
            increment: 1,
            nextTickAt: 371000,
            fullAt: 12671000
        });
    });

    it("recognises full resources", () => {
        expect(
            calculateResourceRegeneration(
                createResource({
                    current: 61
                }),
                fetchedAt
            )
        ).toEqual({
            status: "full"
        });
    });

    it("recognises over-capacity resources", () => {
        expect(
            calculateResourceRegeneration(
                createResource({
                    current: 205,
                    maximum: 150
                }),
                fetchedAt
            )
        ).toEqual({
            status: "over-capacity",
            excess: 55
        });
    });

    it("handles missing regeneration information", () => {
        expect(
            calculateResourceRegeneration(
                createResource({
                    regeneration: undefined
                }),
                fetchedAt
            )
        ).toEqual({
            status: "unavailable"
        });
    });

    it("caps the increment at the remaining capacity", () => {
        const resource = createResource({
            current: 60,
            regeneration: {
                increment: 5,
                intervalSeconds: 300,
                nextTickSeconds: 271,
                fullTimeSeconds: 271
            }
        });

        const result =
            calculateResourceRegeneration(
                resource,
                fetchedAt
            );

        expect(result).toMatchObject({
            status: "regenerating",
            increment: 1
        });
    });

    it.each([
        -1,
        NaN,
        Infinity
    ])("rejects invalid timestamps: %s", timestamp => {
        expect(() =>
            calculateResourceRegeneration(
                createResource(),
                timestamp
            )
        ).toThrow();
    });

    it.each([
        { current: -1 },
        { current: NaN },
        { maximum: 0 },
        { maximum: Infinity }
    ])("rejects invalid resources: %j", overrides => {
        expect(() =>
            calculateResourceRegeneration(
                createResource(overrides),
                fetchedAt
            )
        ).toThrow();
    });

    it.each([
        { increment: 0 },
        { intervalSeconds: 0 },
        { nextTickSeconds: -1 },
        { nextTickSeconds: 301 },
        { fullTimeSeconds: 0 },
        { fullTimeSeconds: 100 },
        { fullTimeSeconds: Infinity }
    ])("handles invalid regeneration: %j", overrides => {
        const resource = createResource();

        resource.regeneration = {
            ...resource.regeneration!,
            ...overrides
        };

        expect(
            calculateResourceRegeneration(
                resource,
                fetchedAt
            )
        ).toEqual({
            status: "unavailable"
        });
    });
});