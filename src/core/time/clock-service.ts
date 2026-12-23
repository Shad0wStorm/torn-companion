import { EventService } from
    "../events/event-service";

export class ClockService {
    private readonly ticks =
        new EventService<number>();

    private timer:
        ReturnType<typeof setInterval> | null = null;

    constructor(
        private readonly intervalMs: number = 1000,

        private readonly now:
            () => number = () => Date.now()
    ) {
        if (
            !Number.isFinite(intervalMs) ||
            intervalMs <= 0
        ) {
            throw new Error("Invalid clock interval.");
        }
    }

    public getCurrentTime(): number {
        return this.now();
    }

    public subscribe(
        listener: (timestamp: number) => void
    ): () => void {
        const subscription = (timestamp: number) => {
            listener(timestamp);
        };

        const unsubscribe =
            this.ticks.subscribe(subscription);

        this.start();

        return () => {
            unsubscribe();

            if (this.ticks.listenerCount === 0) {
                this.stop();
            }
        };
    }

    private start(): void {
        if (this.timer !== null) {
            return;
        }

        this.timer = setInterval(
            () => {
                this.ticks.emit(this.now());
            },
            this.intervalMs
        );
    }

    private stop(): void {
        if (this.timer === null) {
            return;
        }

        clearInterval(this.timer);

        this.timer = null;
    }

    public get subscriberCount(): number {
        return this.ticks.listenerCount;
    }

    public get isRunning(): boolean {
        return this.timer !== null;
    }

    public destroy(): void {
        this.stop();

        this.ticks.clear();
    }
}