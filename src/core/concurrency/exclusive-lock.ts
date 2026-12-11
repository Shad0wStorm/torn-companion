export interface ExclusiveLock {
    runExclusive<T>(
        action: () => T
    ): Promise<T | null>;
}

export class BrowserExclusiveLock
    implements ExclusiveLock {

    constructor(
        private readonly name: string,
        private readonly waitForLock = false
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
                    ifAvailable: !this.waitForLock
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