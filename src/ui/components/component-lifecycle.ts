const cleanups = new WeakMap<
    HTMLElement,
    Set<() => void>
    >();

export function registerComponentCleanup(
    element: HTMLElement,
    cleanup: () => void
): void {
    let callbacks = cleanups.get(element);

    if (!callbacks) {
        callbacks = new Set();

        cleanups.set(
            element,
            callbacks
        );
    }

    callbacks.add(cleanup);
}

export function disposeComponent(
    element: HTMLElement
): void {
    const elements = [
        element,
        ...element.querySelectorAll<HTMLElement>("*")
    ];

    for (const child of elements.reverse()) {
        const callbacks = cleanups.get(child);

        if (!callbacks) {
            continue;
        }

        cleanups.delete(child);

        for (const cleanup of callbacks) {
            try {
                cleanup();
            } catch {
                console.error(
                    "[Torn Companion] Component cleanup failed."
                );
            }
        }
    }
}