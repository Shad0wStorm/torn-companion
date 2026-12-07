import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import {
    ApiKeyService,
    API_KEY_STORAGE
} from "../src/core/api/api-key-service";

import {
    CredentialMonitor
} from "../src/core/api/credential-monitor.ts"

import type {
    CredentialStorageListener
} from "../src/core/api/credential-monitor";

const FIRST_KEY = "1234567890abcdef";
const SECOND_KEY = "abcdef1234567890";

function setup() {
    const storage = new Map<string, string>();

    const credentials = new ApiKeyService({
        getItem: key => storage.get(key) ?? null,

        setItem: (key, value) => {
            storage.set(key, value);
        },

        removeItem: key => {
            storage.delete(key);
        }
    });

    let listener:
        CredentialStorageListener | undefined;

    const addListener = vi.fn(
        (
            _key: string,
            callback: CredentialStorageListener
        ) => {
            listener = callback;
            return 1;
        }
    );

    const removeListener = vi.fn(
        (_id: number) => {
            listener = undefined;
        }
    );

    const monitor = new CredentialMonitor(
        credentials,
        {
            addListener,
            removeListener
        }
    );

    const onChange = vi.fn();

    credentials.subscribe(onChange);

    function simulateChange(
        oldValue: unknown,
        newValue: unknown,
        remote = true
    ): void {
        listener?.(
            API_KEY_STORAGE,
            oldValue,
            newValue,
            remote
        );
    }

    return {
        credentials,
        monitor,
        addListener,
        removeListener,
        onChange,
        simulateChange
    };
}

describe("CredentialMonitor", () => {
    it("starts inactive", () => {
        const { monitor } = setup();

        expect(monitor.isRunning).toBe(false);
    });

    it("registers a credential storage listener", () => {
        const {
            monitor,
            addListener
        } = setup();

        monitor.start();

        expect(monitor.isRunning).toBe(true);

        expect(addListener).toHaveBeenCalledWith(
            API_KEY_STORAGE,
            expect.any(Function)
        );
    });

    it("prevents duplicate listeners", () => {
        const {
            monitor,
            addListener
        } = setup();

        monitor.start();
        monitor.start();

        expect(addListener).toHaveBeenCalledTimes(1);
    });

    it("removes the listener when stopped", () => {
        const {
            monitor,
            removeListener
        } = setup();

        monitor.start();
        monitor.stop();

        expect(removeListener).toHaveBeenCalledWith(1);
        expect(monitor.isRunning).toBe(false);
    });

    it("handles stopping an inactive monitor", () => {
        const {
            monitor,
            removeListener
        } = setup();

        monitor.stop();

        expect(removeListener).not.toHaveBeenCalled();
    });

    it("allows restarting the monitor", () => {
        const {
            monitor,
            addListener
        } = setup();

        monitor.start();
        monitor.stop();
        monitor.start();

        expect(monitor.isRunning).toBe(true);

        expect(addListener).toHaveBeenCalledTimes(2);
    });

    it("detects external credential replacement", () => {
        const {
            monitor,
            credentials,
            simulateChange,
            onChange
        } = setup();

        monitor.start();

        simulateChange(FIRST_KEY, SECOND_KEY);

        expect(credentials.getRevision()).toBe(1);

        expect(onChange).toHaveBeenCalledWith({
            type: "credentials-changed",
            reason: "external",
            timestamp: expect.any(Number)
        });
    });

    it("detects external credential removal", () => {
        const {
            monitor,
            credentials,
            simulateChange
        } = setup();

        monitor.start();

        simulateChange(FIRST_KEY, undefined);

        expect(credentials.getRevision()).toBe(1);
    });

    it("detects externally added credentials", () => {
        const {
            monitor,
            credentials,
            simulateChange
        } = setup();

        monitor.start();

        simulateChange(undefined, FIRST_KEY);

        expect(credentials.getRevision()).toBe(1);
    });

    it("ignores unchanged credentials", () => {
        const {
            monitor,
            credentials,
            simulateChange,
            onChange
        } = setup();

        monitor.start();

        simulateChange(FIRST_KEY, FIRST_KEY);

        expect(credentials.getRevision()).toBe(0);
        expect(onChange).not.toHaveBeenCalled();
    });

    it("ignores local storage notifications", () => {
        const {
            monitor,
            credentials,
            simulateChange
        } = setup();

        monitor.start();

        simulateChange(
            FIRST_KEY,
            SECOND_KEY,
            false
        );

        expect(credentials.getRevision()).toBe(0);
    });

    it("detects credentials becoming invalid", () => {
        const {
            monitor,
            credentials,
            simulateChange
        } = setup();

        monitor.start();

        simulateChange(FIRST_KEY, "invalid");

        expect(credentials.getRevision()).toBe(1);
    });

    it("does not include API keys in events", () => {
        const {
            monitor,
            simulateChange,
            onChange
        } = setup();

        monitor.start();

        simulateChange(FIRST_KEY, SECOND_KEY);

        const event = JSON.stringify(
            onChange.mock.calls
        );

        expect(event).not.toContain(FIRST_KEY);
        expect(event).not.toContain(SECOND_KEY);
    });

    it("does not receive changes after stopping", () => {
        const {
            monitor,
            credentials,
            simulateChange
        } = setup();

        monitor.start();
        monitor.stop();

        simulateChange(FIRST_KEY, SECOND_KEY);

        expect(credentials.getRevision()).toBe(0);
    });

    it("detects removing and restoring the same key", () => {
        const {
            monitor,
            credentials,
            simulateChange
        } = setup();

        monitor.start();

        simulateChange(FIRST_KEY, undefined);
        simulateChange(undefined, FIRST_KEY);

        expect(credentials.getRevision()).toBe(2);
    });
});