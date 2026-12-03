import {
    getToolInput,
    saveToolInput
} from "../../core/storage/settings";

export function bindPersistentInputs(
    container: HTMLElement,
    toolId: string
): void {
    const inputs =
        container.querySelectorAll<HTMLInputElement>(
            "input[id]"
        );

    for (const input of inputs) {
        input.value = getToolInput(
            toolId,
            input.id,
            input.value
        );

        input.addEventListener("input", () => {
            saveToolInput(
                toolId,
                input.id,
                input.value
            );
        });
    }
}