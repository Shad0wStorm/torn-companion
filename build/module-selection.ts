export const MODULE_CATALOGUE = [
    {
        id: "player-dashboard",
        importPath: "./player-dashboard",
        exportName: "playerDashboardModule"
    },
    {
        id: "chain-calculator",
        importPath: "./chain-calculator",
        exportName: "chainCalculatorModule"
    },
    {
        id: "travel-calculator",
        importPath: "./travel-calculator",
        exportName: "travelCalculatorModule"
    }
] as const;

export type ModuleEntry = typeof MODULE_CATALOGUE[number];

export type BuildProfileName = 
    | "full"
    | "lite"
    | "custom";
    
export function resolveProfileName(
    mode: string
): BuildProfileName {
    switch (mode) {
        case "production":
        case "development":
        case "test":
        case "full":
            return "full";
        case "lite":
            return "lite";
        case "custom":
            return "custom";
        default:
            throw new Error(
                `Unknown build profile: ${mode}`
            );
    }       
}

export function resolveModuleSelection( profile: unknown ): ModuleEntry[] {
    if (
        typeof profile !== "object" ||
        profile === null ||
        !("modules" in profile)
    ) {
        throw new Error(
            "Build profile must contain a modules property."
        );
    }

    const selection = profile.modules;
    if (selection === "all") {
        return [...MODULE_CATALOGUE];
    }

    if (!Array.isArray(selection)) {
        throw new Error("Modules must be an array or 'all'.");
    }

    const modules: ModuleEntry[] = [];
    const selectedIds = new Set<string>();

    for (const id of selection) {
        if (typeof id !== "string") {
            throw new Error("Module identifiers must be strings")
        }

        if (selectedIds.has(id)) {
            throw new Error(
                `Duplicate module identifier: ${id}`
            );
        }

        const module = MODULE_CATALOGUE.find(
            entry => entry.id === id
        );

        if(!module) {
            throw new Error(
                `Unknown module: ${id}`
            );
        }

        selectedIds.add(id);
        modules.push(module);
    }

    return modules;
}

export function generateModuleSelection(profile: unknown): string {
    const modules = resolveModuleSelection(profile);

    const imports = modules.map((module, index) => 
    `import { ${module.exportName } as module${index} } from "${module.importPath}";`)
    const references = modules.map(
        (_, index) => `module${index}`
    );

    return [
        ...imports,
        "",
        `export const selectedModules = [${references.join(", ")}];`
    ].join("\n");
}