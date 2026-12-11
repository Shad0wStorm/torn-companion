export interface ExclusiveLock {
    runExclusive<T>(
        action: () => T
    ): Promise<T | null>;
}

export class BrowserExclusiveLock
    implements ExclusiveLock {

    constructor(
        private readonly name: string
    ) {}

    public async runExclusive<T>(
        action: () => T
    ): Promise<T | null> {
        try {
            if (
                typeof navigator === "undefined" ||
                !navigator.locks
            ) {
                return null;
            }

            return await navigator.locks.request(
                this.name,
                {
                    mode: "exclusive",
                    ifAvailable: true
                },
                (lock) => {
                    if (!lock) {
                        return null;
                    }

                    return action();
                }
            );
        } catch {
            return null;
        }
    }
}