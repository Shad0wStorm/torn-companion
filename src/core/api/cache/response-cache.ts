export interface CacheEntry<T> {
    data: T;
    fetchedAt: number;
    expiresAt: number;
}

export class ResponseCache<T> {
    private readonly entries =
        new Map<string, CacheEntry<T>>();

    constructor(
        private readonly now = () => Date.now()
    ) {}

    public get(
        key: string
    ): CacheEntry<T> | null {
        const entry = this.entries.get(key);

        if (!entry) {
            return null;
        }

        if (this.now() >= entry.expiresAt) {
            this.entries.delete(key);

            return null;
        }

        return { ...entry };
    }

    public set(
        key: string,
        data: T,
        ttlMs: number
    ): CacheEntry<T> {
        if (
            !Number.isFinite(ttlMs) ||
            ttlMs <= 0
        ) {
            throw new Error(
                "Invalid cache duration."
            );
        }

        const fetchedAt = this.now();

        const entry: CacheEntry<T> = {
            data,
            fetchedAt,
            expiresAt: fetchedAt + ttlMs
        };

        this.entries.set(key, entry);

        return { ...entry };
    }

    public has(key: string): boolean {
        return this.get(key) !== null;
    }

    public invalidate(key: string): void {
        this.entries.delete(key);
    }

    public clear(): void {
        this.entries.clear();
    }
}