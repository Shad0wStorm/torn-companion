export class RateLimiter {
    private requests: number[] =[];

    constructor(
        private readonly limit = 20,
        private readonly windowMs = 60_000,
        private readonly now = () => Date.now()
    ) {}

    public tryAcquire(): boolean {
        const currentTime = this.now();

        this.requests = this.requests.filter(
            timestamp =>
                currentTime - timestamp < this.windowMs
        );

        if (this.requests.length >= this.limit) {
            return false;
        }

        this.requests.push(currentTime);

        return true;
    }
}