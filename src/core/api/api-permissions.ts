import type { ApiKeyInfo } from "../../types/torn-api";

export interface ApiPermission {
    category: string;
    selection: string;
}

export function hasPermission(
    info: ApiKeyInfo,
    category: string,
    selection: string
): boolean {
    return (
        info.selections[category]
            ?.includes(selection) ?? false
    );
}

export function hasPermissions(
    info: ApiKeyInfo,
    permissions: readonly ApiPermission[]
): boolean {
    return permissions.every(
        permission => hasPermission(
            info, 
            permission.category,
            permission.selection
        )
    );
}

export function getMissingPermissions(
    info: ApiKeyInfo,
    permissions: readonly ApiPermission[]
): ApiPermission[] {
    return permissions.filter(
        permission => !hasPermission(
            info,
            permission.category,
            permission.selection
        )
    );
}