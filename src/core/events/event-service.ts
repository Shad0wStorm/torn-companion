export type EventLister<T> = (event: T) => void;

export class EventService<T> {
    private readonly listeners = 
        new Set<EventLister<T>>();

    public subscribe(
        listener: EventLister<T>
    ): () => void {
        this.listeners.add(listener);

        return () => {
            this.listeners.delete(listener);
        };
    }

    public emit(event: T): void {
        for (const listener of [...this.listeners]) {
            try {
                listener(event);
            } catch {
                console.error(
                    "[Torn Companion] Event listener failed."
                );
            }
        }
    }

    public clear(): void {
        this.listeners.clear();
    }

    public get listenerCount(): number {
        return this.listeners.size;
    }
}