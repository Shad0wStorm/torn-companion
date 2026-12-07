export function requireElement<T extends Element>(
    container: ParentNode,
    selector: string
): T {
    const element = container.querySelector<T>(selector);

    if (!element) {
        throw new Error(
            `Required DOM element not found: ${selector}`
        );
    }

    return element;
}