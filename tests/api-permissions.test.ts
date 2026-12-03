import {
    describe,
    expect,
    it
} from "vitest";

import {
    hasPermission,
    hasPermissions,
    getMissingPermissions
} from "../src/core/api/api-permissions";

import type {
    ApiKeyInfo
} from "../src/types/torn-api";

describe("API Permissions", () => {
    const info: ApiKeyInfo = {
        userId: 1234567,
        accessLevel: 1,
        accessType: "Custom",

        selections: {
            user: [
                "basic",
                "bars",
                "cooldowns"
            ],
            faction: [],
            key: ["info"]
        }
    };

    it("recognises an available permission", () => {
        expect(
            hasPermission(info, "user", "bars")
        ).toBe(true);
    });

    it("rejects a missing permission", () => {
        expect(
            hasPermission(info, "user", "money")
        ).toBe(false);
    });

    it("handles an unknown category", () => {
        expect(
            hasPermission(info, "market", "bazaar")
        ).toBe(false);
    });

    it("handles an empty category", () => {
        expect(
            hasPermission(
                info,
                "faction",
                "applications"
            )
        ).toBe(false);
    });

    it("accepts multiple available permissions", () => {
        expect(
            hasPermissions(info, [
                {
                    category: "user",
                    selection: "basic"
                },
                {
                    category: "user",
                    selection: "bars"
                }
            ])
        ).toBe(true);
    });

    it("rejects incomplete permission requirements", () => {
        expect(
            hasPermissions(info, [
                {
                    category: "user",
                    selection: "bars"
                },
                {
                    category: "user",
                    selection: "money"
                }
            ])
        ).toBe(false);
    });

    it("identifies missing permissions", () => {
        expect(
            getMissingPermissions(info, [
                {
                    category: "user",
                    selection: "bars"
                },
                {
                    category: "user",
                    selection: "money"
                }
            ])
        ).toEqual([
            {
                category: "user",
                selection: "money"
            }
        ]);
    });

    it("accepts an empty requirements list", () => {
        expect(
            hasPermissions(info, [])
        ).toBe(true);
    });

    it("returns no missing permissions when all are available", () => {
        expect(
            getMissingPermissions(info, [
                {
                    category: "user",
                    selection: "basic"
                }
            ])
        ).toEqual([]);
    });
});