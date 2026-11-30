const INDICATOR_ID = "torn-companion-indicator";

export function createStatusIndicator(): void {
    if (document.getElementById(INDICATOR_ID)) {
        return;
    }

    const indicator = document.createElement("div");

    indicator.id = INDICATOR_ID;
    indicator.textContent = "Torn Companion Active";

    Object.assign(indicator.style, {
        position: "fixed",
        bottom: "20px",
        right: "20px",
        backgroundColor: "#1e293b",
        color: "#ffffff",
        padding: "10px 16px",
        borderRadius: "8px",
        fontSize: "13px",
        fontWeight: "600",
        zIndex: "99999",
        pointerEvents: "none",
        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.25)"
    });

    document.body.appendChild(indicator);
}

export function removeStatusIndicator(): void {
    document.getElementById(INDICATOR_ID)?.remove();
}