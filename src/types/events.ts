export interface CredentialChangeEvent {
    type: "credentials-changed";
    reason: "saved" | "removed";
    timestamp: number;
}