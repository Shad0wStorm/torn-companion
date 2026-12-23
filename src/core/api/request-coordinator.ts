export class RequestCoordinator<T> {
    private readonly pending =
        new Map<string, Promise<T>>();

    public execute(
        key: string,
        request: () => Promise<T>
    ): Promise<T> {
        const existing = this.pending.get(key);

        if (existing) {
            return existing;
        }

        const promise = Promise.resolve()
            .then(request)
            .finally(() => {
                if (this.pending.get(key) === promise) {
                    this.pending.delete(key);
                }
            });

        this.pending.set(key, promise);

        return promise;
    }

    public has(key: string): boolean {
        return this.pending.has(key);
    }

    public clear(): void {
        this.pending.clear();
    }

    public get size(): number {
        return this.pending.size;
    }
}