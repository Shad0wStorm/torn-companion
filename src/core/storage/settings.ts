import { StorageService } from "./storage-service";

const storage = new StorageService({
    getItem: key => window.localStorage.getItem(key),

    setItem: (key, value) => {
        window.localStorage.setItem(key, value);
    },

    removeItem: key => {
        window.localStorage.removeItem(key);
    }
});

export interface PanelSettings {
    minimised: boolean;
    activeTool: string | null;
}

const DEFAULT_PANEL_SETTINGS: PanelSettings = {
    minimised: false,
    activeTool: null
};

function isPanelSettings(
    value: unknown
): value is PanelSettings {
    if (typeof value !== "object" || value === null) {
        return false;
    }

    const settings = value as Record<string, unknown>;

    return (
        typeof settings.minimised === "boolean" &&
        (
            settings.activeTool === null ||
            typeof settings.activeTool === "string"
        )
    );
}

function isString(value: unknown): value is string {
    return typeof value === "string";
}

export function getPanelSettings(): PanelSettings {
    return storage.get(
        "panel-settings",
        { ...DEFAULT_PANEL_SETTINGS },
        isPanelSettings
    );
}

export function savePanelSettings(
    settings: PanelSettings
): boolean {
    return storage.set("panel-settings", settings);
}

export function getToolInput(
    toolId: string,
    inputId: string,
    fallback: string
): string {
    return storage.get(
        `tool:${toolId}:${inputId}`,
        fallback,
        isString
    );
}

export function saveToolInput(
    toolId: string,
    inputId: string,
    value: string
): boolean {
    return storage.set(
        `tool:${toolId}:${inputId}`,
        value
    );
}