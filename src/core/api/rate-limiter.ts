import { API_POLICIES } from "./api-policies";

export class RateLimiter {
    private requests: number[] = [];

    constructor(
        private readonly limit: number =
            API_POLICIES.REQUEST_LIMIT,

        private readonly windowMs: number =
            API_POLICIES.REQUEST_WINDOW_MS,

        private readonly now: () => number =
            () => Date.now()
    ) { }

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