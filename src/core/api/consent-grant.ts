const CONSENT_GRANT_PATTERN =
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

export function isConsentGrantId(
    value: unknown
): value is string {
    return (
        typeof value === "string" &&
        value.length === 36 &&
        CONSENT_GRANT_PATTERN.test(value)
    );
}

export function createConsentGrantId(): string {
    const grantId = crypto.randomUUID();

    if (!isConsentGrantId(grantId)) {
        throw new Error(
            "Unable to create a valid consent grant."
        );
    }

    return grantId;
}