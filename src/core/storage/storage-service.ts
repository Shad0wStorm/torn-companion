export interface StorageAdapter {
    getItem(key:string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}

export class StorageService {
    constructor(
        private readonly adapter: StorageAdapter,
        private readonly prefix = "torn-companion:"
    ) {}

    private getKey(key: string): string {
        return `${this.prefix}${key}`;
    }

    public get<T>(
        key: string,
        fallback: T,
        validate: (value: unknown) => value is T
    ): T {
        try {
            const raw = this.adapter.getItem(
                this.getKey(key)
            );

            if (raw === null) {
                return fallback;
            }

            const parsed: unknown = JSON.parse(raw);

            return validate(parsed)
                ? parsed
                : fallback;
        } catch {
            return fallback;
        }
    }

    public set<T>(key: string, value: T): boolean {
        try {
            const serialised = JSON.stringify(value);

            if (serialised === undefined) {
                return false;
            }

            this.adapter.setItem(
                this.getKey(key),
                serialised
            );

            return true;
        } catch {
            return false;
        }
    }

    public remove(key: string): boolean {
        try {
            this.adapter.removeItem(
                this.getKey(key)
            );

            return true;
        } catch {
            return false;
        }
    }
}