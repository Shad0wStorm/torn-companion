import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import {
    AutomaticRetrievalSettings
} from "../src/core/api/automatic-retrieval-settings";

function setup(initialValue: unknown = false) {
    let storedValue = initialValue;

    let hasCredentials = true;

    const storage = {
        getEnabled: vi.fn(
            () => storedValue
        ),

        setEnabled: vi.fn(
            (enabled: boolean) => {
                storedValue = enabled;
            }
        )
    };

    function createSettings() {
        return new AutomaticRetrievalSettings(
            storage,
            () => hasCredentials
        );
    }

    return {
        settings: createSettings(),

        storage,

        createSettings,

        setCredentials(available: boolean) {
            hasCredentials = available;
        }
    };
}

describe("AutomaticRetrievalSettings", () => {
    it("defaults to disabled", () => {
        const { settings } = setup();

        expect(settings.isEnabled())
            .toBe(false);
    });

    it("supports explicit opt-in", () => {
        const { settings } = setup();

        expect(settings.setEnabled(true))
            .toBe(true);

        expect(settings.isEnabled())
            .toBe(true);
    });

    it("supports opting out", () => {
        const { settings } = setup(true);

        expect(settings.setEnabled(false))
            .toBe(true);

        expect(settings.isEnabled())
            .toBe(false);
    });

    it("persists the preference", () => {
        const {
            settings,
            createSettings
        } = setup();

        settings.setEnabled(true);

        expect(createSettings().isEnabled())
            .toBe(true);
    });

    it("requires credentials before enabling", () => {
        const {
            settings,
            setCredentials,
            storage
        } = setup();

        setCredentials(false);

        expect(settings.setEnabled(true))
            .toBe(false);

        expect(storage.setEnabled)
            .not.toHaveBeenCalled();
    });

    it("returns disabled without credentials", () => {
        const {
            settings,
            setCredentials
        } = setup(true);

        setCredentials(false);

        expect(settings.isEnabled())
            .toBe(false);
    });

    it("allows disabling without credentials", () => {
        const {
            settings,
            setCredentials
        } = setup(true);

        setCredentials(false);

        expect(settings.setEnabled(false))
            .toBe(true);
    });

    it("supports revoking consent", () => {
        const { settings } = setup(true);

        expect(settings.revoke())
            .toBe(true);

        expect(settings.isEnabled())
            .toBe(false);
    });

    it("does not restore revoked consent", () => {
        const {
            settings,
            setCredentials
        } = setup(true);

        setCredentials(false);

        settings.revoke();

        setCredentials(true);

        expect(settings.isEnabled())
            .toBe(false);
    });

    it("notifies subscribers when enabled", () => {
        const { settings } = setup();

        const listener = vi.fn();

        settings.subscribe(listener);

        settings.setEnabled(true);

        expect(listener)
            .toHaveBeenCalledWith(true, "local");
    });

    it("notifies subscribers when disabled", () => {
        const { settings } = setup(true);

        const listener = vi.fn();

        settings.subscribe(listener);

        settings.setEnabled(false);

        expect(listener)
            .toHaveBeenCalledWith(false, "local");
    });

    it("notifies subscribers when revoked", () => {
        const { settings } = setup(true);

        const listener = vi.fn();

        settings.subscribe(listener);

        settings.revoke();

        expect(listener)
            .toHaveBeenCalledWith(false, "local");
    });

    it("supports unsubscribing", () => {
        const { settings } = setup();

        const listener = vi.fn();

        const unsubscribe =
            settings.subscribe(listener);

        unsubscribe();

        settings.setEnabled(true);

        expect(listener)
            .not.toHaveBeenCalled();
    });

    it("handles storage read failures", () => {
        const {
            settings,
            storage
        } = setup();

        storage.getEnabled
            .mockImplementationOnce(() => {
                throw new Error("Read failed");
            });

        expect(settings.isEnabled())
            .toBe(false);
    });

    it("handles storage write failures", () => {
        const {
            settings,
            storage
        } = setup();

        storage.setEnabled
            .mockImplementationOnce(() => {
                throw new Error("Write failed");
            });

        expect(settings.setEnabled(true))
            .toBe(false);
    });

    it("does not notify after a failed write", () => {
        const {
            settings,
            storage
        } = setup();

        const listener = vi.fn();

        settings.subscribe(listener);

        storage.setEnabled
            .mockImplementationOnce(() => {
                throw new Error("Write failed");
            });

        settings.setEnabled(true);

        expect(listener)
            .not.toHaveBeenCalled();
    });

    it.each([
        null,
        undefined,
        "true",
        1,
        {}
    ])(
        "rejects invalid stored preferences: %s",
        value => {
            const { settings } = setup(value);

            expect(settings.isEnabled())
                .toBe(false);
        }
    );

    it("handles credential storage failures", () => {
        const { storage } = setup();

        const settings =
            new AutomaticRetrievalSettings(
                storage,
                () => {
                    throw new Error(
                        "Credentials unavailable"
                    );
                }
            );

        expect(settings.isEnabled())
            .toBe(false);

        expect(settings.setEnabled(true))
            .toBe(false);
    });

    it("notifies subscribers when externally enabled", () => {
        const {
            settings,
            storage
        } = setup();

        const listener = vi.fn();

        settings.subscribe(listener);

        storage.getEnabled.mockReturnValue(true);

        settings.notifyExternalChange();

        expect(listener)
            .toHaveBeenCalledExactlyOnceWith(
                true,
                "external"
            );

        expect(storage.setEnabled)
            .not.toHaveBeenCalled();
    });

    it("notifies subscribers when externally disabled", () => {
        const {
            settings,
            storage
        } = setup(true);

        const listener = vi.fn();

        settings.subscribe(listener);

        storage.getEnabled.mockReturnValue(false);

        settings.notifyExternalChange();

        expect(listener)
            .toHaveBeenCalledExactlyOnceWith(
                false,
                "external"
            );

        expect(storage.setEnabled)
            .not.toHaveBeenCalled();
    });

    it("rejects external enablement without credentials", () => {
        const {
            settings,
            storage,
            setCredentials
        } = setup(true);

        const listener = vi.fn();

        settings.subscribe(listener);

        setCredentials(false);

        settings.notifyExternalChange();

        expect(listener)
            .toHaveBeenCalledWith(
                false,
                "external"
            );

        expect(storage.setEnabled)
            .not.toHaveBeenCalled();
    });

    it("fails closed when external preference reading fails", () => {
        const {
            settings,
            storage
        } = setup(true);

        const listener = vi.fn();

        settings.subscribe(listener);

        storage.getEnabled.mockImplementationOnce(() => {
            throw new Error("Storage unavailable");
        });

        settings.notifyExternalChange();

        expect(listener)
            .toHaveBeenCalledWith(
                false,
                "external"
            );

        expect(storage.setEnabled)
            .not.toHaveBeenCalled();
    });

    it("does not notify unsubscribed external listeners", () => {
        const { settings } = setup(true);

        const listener = vi.fn();

        const unsubscribe =
            settings.subscribe(listener);

        unsubscribe();

        settings.notifyExternalChange();

        expect(listener)
            .not.toHaveBeenCalled();
    });

    it("distinguishes local and external preference changes", () => {
        const {
            settings,
            storage
        } = setup();

        const listener = vi.fn();

        settings.subscribe(listener);

        settings.setEnabled(true);

        storage.getEnabled.mockReturnValue(false);

        settings.notifyExternalChange();

        expect(listener)
            .toHaveBeenNthCalledWith(
                1,
                true,
                "local"
            );

        expect(listener)
            .toHaveBeenNthCalledWith(
                2,
                false,
                "external"
            );

        expect(storage.setEnabled)
            .toHaveBeenCalledTimes(1);

        expect(listener)
            .toHaveBeenCalledTimes(2);
    });
});