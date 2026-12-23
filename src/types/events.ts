export interface CredentialChangeEvent {
    type: "credentials-changed";
    
    reason: 
        | "saved" 
        | "removed" 
        | "external";

    timestamp: number;
}