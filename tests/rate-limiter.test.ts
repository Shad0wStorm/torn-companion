import { describe, expect, it } from "vitest";

import { 
    RateLimiter
} from "../src/core/api/rate-limiter";

describe("Rate Limiter", () => {
    it("allows the first request", () => {
        const limiter = new RateLimiter();

        expect(limiter.tryAcquire()).toBe(true);
    });

    it("allows requests up to the configured limit", () => {
        const limiter = new RateLimiter(3);

        expect(limiter.tryAcquire()).toBe(true);
        expect(limiter.tryAcquire()).toBe(true);
        expect(limiter.tryAcquire()).toBe(true);
    });

    it("rejects requests exceeding the limit", () => {
        const limiter = new RateLimiter(2);

        limiter.tryAcquire();
        limiter.tryAcquire();

        expect(limiter.tryAcquire()).toBe(false);
    })

    it("allows requests after the window expires", () => {
        let now = 0;

        const limiter = new RateLimiter(
            1,
            60_000,
            () => now
        );

        expect(limiter.tryAcquire()).toBe(true);

        now = 60_000;
        
        expect(limiter.tryAcquire()).toBe(true);
    })

    it("rejects requests before the window expires", () => {
        let now = 0;

        const limiter = new RateLimiter(
            2,
            60_000,
            () => now
        );

        expect(limiter.tryAcquire()).toBe(true);

        now = 30_000;

        expect(limiter.tryAcquire()).toBe(true);

        now = 60_000;
        expect(limiter.tryAcquire()).toBe(true);
        expect(limiter.tryAcquire()).toBe(false);
    });

    it("uses a rolling request window", () => {
        let now = 0;

        const limiter = new RateLimiter(
            2,
            60_000,
            () => now
        );

        expect(limiter.tryAcquire()).toBe(true);

        now = 30_000;

        expect(limiter.tryAcquire()).toBe(true);

        now = 60_000;

        expect(limiter.tryAcquire()).toBe(true);
        expect(limiter.tryAcquire()).toBe(false);
    });

    it("defaults to twenty requests per minute", () => {
        const limiter = new RateLimiter(
            undefined,
            undefined,
            () => 0
        );

        for (let i = 0; i < 20; i++) {
            expect(limiter.tryAcquire()).toBe(true);
        }

        expect(limiter.tryAcquire()).toBe(false);
    })
})