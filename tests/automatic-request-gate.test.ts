import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import { AutomaticRequestGate } from
    "../src/core/api/automatic-request-gate";

import type {
    RequestLock,
    AutomaticRequestStorage
} from "../src/core/api/automatic-request-gate";

function setup() {
    let timestamp: unknown = null;
    let currentTime = 100_000;

    const storage: AutomaticRequestStorage = {
        getLastRequest: vi.fn(
            () => timestamp
        ),

        setLastRequest: vi.fn(value => {
            timestamp = value;
        })
    };

    const lock: RequestLock = {
        runExclusive: vi.fn(
            async action => action()
        )
    };

    function createGate() {
        return new AutomaticRequestGate(
            storage,
            lock,
            30_000,
            () => currentTime
        );
    }

    return {
        gate: createGate(),
        storage,
        lock,
        createGate,

        advanceTime(milliseconds: number) {
            currentTime += milliseconds;
        },

        setTimestamp(value: unknown) {
            timestamp = value;
        }
    };
}

describe("AutomaticRequestGate", () => {
    it("allows the first automatic request", async () => {
        const { gate } = setup();

        expect(await gate.tryAcquire())
            .toBe(true);
    });

    it("records the request timestamp", async () => {
        const { gate, storage } = setup();

        await gate.tryAcquire();

        expect(storage.setLastRequest)
            .toHaveBeenCalledWith(100_000);
    });

    it("rejects an immediate second request", async () => {
        const { gate } = setup();

        await gate.tryAcquire();

        expect(await gate.tryAcquire())
            .toBe(false);
    });

    it("rejects requests before the interval expires", async () => {
        const { gate, advanceTime } = setup();

        await gate.tryAcquire();

        advanceTime(29_999);

        expect(await gate.tryAcquire())
            .toBe(false);
    });

    it("allows requests when the interval expires", async () => {
        const { gate, advanceTime } = setup();

        await gate.tryAcquire();

        advanceTime(30_000);

        expect(await gate.tryAcquire())
            .toBe(true);
    });

    it("does not extend the interval on rejection", async () => {
        const { gate, advanceTime } = setup();

        await gate.tryAcquire();

        advanceTime(20_000);

        expect(await gate.tryAcquire())
            .toBe(false);

        advanceTime(10_000);

        expect(await gate.tryAcquire())
            .toBe(true);
    });

    it("shares the budget across gate instances", async () => {
        const { gate, createGate } = setup();

        const secondGate = createGate();

        expect(await gate.tryAcquire())
            .toBe(true);

        expect(await secondGate.tryAcquire())
            .toBe(false);
    });

    it("preserves the budget after recreation", async () => {
        const { gate, createGate } = setup();

        await gate.tryAcquire();

        const recreatedGate = createGate();

        expect(await recreatedGate.tryAcquire())
            .toBe(false);
    });

    it("allows only one simultaneous reservation", async () => {
        const { gate, createGate } = setup();

        const results = await Promise.all([
            gate.tryAcquire(),
            createGate().tryAcquire(),
            createGate().tryAcquire()
        ]);

        expect(results.filter(Boolean))
            .toHaveLength(1);
    });

    it("denies requests when the lock is unavailable", async () => {
        const { gate, lock, storage } = setup();

        vi.mocked(lock.runExclusive)
            .mockResolvedValueOnce(false);

        expect(await gate.tryAcquire())
            .toBe(false);

        expect(storage.setLastRequest)
            .not.toHaveBeenCalled();
    });

    it("handles lock failures safely", async () => {
        const { gate, lock } = setup();

        vi.mocked(lock.runExclusive)
            .mockRejectedValueOnce(
                new Error("Lock unavailable")
            );

        expect(await gate.tryAcquire())
            .toBe(false);
    });

    it("handles storage read failures safely", async () => {
        const { gate, storage } = setup();

        vi.mocked(storage.getLastRequest)
            .mockImplementationOnce(() => {
                throw new Error("Read failed");
            });

        expect(await gate.tryAcquire())
            .toBe(false);
    });

    it("handles storage write failures safely", async () => {
        const { gate, storage } = setup();

        vi.mocked(storage.setLastRequest)
            .mockImplementationOnce(() => {
                throw new Error("Write failed");
            });

        expect(await gate.tryAcquire())
            .toBe(false);
    });

    it.each([
        "invalid",
        NaN,
        Infinity,
        -1,
        {}
    ])(
        "rejects invalid stored timestamps: %s",
        value => {
            const { gate, setTimestamp } = setup();

            setTimestamp(value);

            return expect(gate.tryAcquire())
                .resolves.toBe(false);
        }
    );

    it("handles the system clock moving backwards", async () => {
        const { gate, advanceTime } = setup();

        await gate.tryAcquire();

        advanceTime(-10_000);

        expect(await gate.tryAcquire())
            .toBe(false);
    });

    it("does not store credential information", async () => {
        const { gate, storage } = setup();

        await gate.tryAcquire();

        expect(storage.setLastRequest)
            .toHaveBeenCalledExactlyOnceWith(
                100_000
            );
    });
});