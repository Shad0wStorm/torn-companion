const STYLE_ID = "torn-companion-styles";

export function injectCompanionStyles(): void {
    if (document.getElementById(STYLE_ID)) {
        return;
    }

    const style = document.createElement("style");

    style.id = STYLE_ID;

    style.textContent = `
        #torn-companion-panel {
            position: fixed;
            bottom: 40px;
            right: 20px;
            width: 340px;
            max-width: calc(100vw - 40px);
            max-height: calc(100vh - 40px);
            overflow-y: auto;
            box-sizing: border-box;
            background: #1e293b;
            color: #ffffff;
            padding: 16px;
            border: 1px solid #475569;
            border-radius: 12px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.4);
            z-index: 99999;
            font-family: Arial, sans-serif;
            font-size: 14px;
            line-height: 1.5;
        }

        #torn-companion-panel * {
            box-sizing: border-box;
        }

        #torn-companion-panel [hidden] {
            display: none !important;
        }

        #torn-companion-panel h3 {
            color: #ffffff;
            font-size: 16px;
            margin: 12px 0;
        }

        #torn-companion-panel p {
            margin: 8px 0;
            color: #e2e8f0;
        }

        #torn-companion-panel small {
            color: #94a3b8;
        }

        #torn-companion-panel label {
            display: block;
            color: #e2e8f0;
            margin-top: 10px;
        }

        #torn-companion-panel input {
            width: 100%;
            padding: 10px;
            margin: 5px 0;
            font-size: 16px;
            color: #ffffff;
            background: #0f172a;
            border: 1px solid #64748b;
            border-radius: 6px;
        }

        #torn-companion-panel button {
            background: #334155;
            color: #ffffff;
            border: 1px solid #475569;
            border-radius: 6px;
            padding: 10px;
            min-height: 44px;
            cursor: pointer;
            font-size: 13px;
            text-shadow: none;
        }

        #torn-companion-panel button:hover {
            background: #475569;
        }

        #torn-companion-panel button:focus-visible,
        #torn-companion-panel input:focus-visible {
            outline: 2px solid #fbbf24;
            outline-offset: 2px;
        }

        #torn-companion-panel .tc-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
        }

        #torn-companion-panel .tc-content {
            border-top: 1px solid #475569;
            margin-top: 12px;
            padding-top: 12px;
        }

        #torn-companion-panel .tc-tool-card {
            display: flex;
            align-items: center;
            gap: 12px;
            width: 100%;
            text-align: left;
            margin-top: 10px;
            padding: 12px;
        }

        #torn-companion-panel .tc-tool-icon {
            font-size: 24px;
        }

        #torn-companion-panel .tc-tool-details {
            display: flex;
            flex-direction: column;
            gap: 4px;
        }

        #torn-companion-panel .tc-result-highlight {
            background: #0f172a;
            padding: 12px;
            border-radius: 8px;
            margin: 12px 0;
        }

        #torn-companion-panel .tc-result-highlight strong {
            display: block;
            font-size: 24px;
        }

        #torn-companion-panel .tc-positive {
            color: #86efac;
        }

        #torn-companion-panel .tc-negative {
            color: #fca5a5;
        }

        #torn-companion-panel progress {
            width: 100%;
            accent-color: #f59e0b;
        }

        #torn-companion-panel .tc-footer {
            border-top: 1px solid #475569;
            margin-top: 16px;
            padding-top: 10px;
            font-size: 11px;
            color: #94a3b8;
        }
        
        #torn-companion-panel .tc-full-width {
            width: 100%;
            margin-top: 8px;
        }

        #torn-companion-panel .tc-warning {
            color: #fde047;
        }

        #torn-companion-panel button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }

        #torn-companion-panel hr {
            border: 0;
            border-top: 1px solid #475569;
            margin: 16px 0;
        }

        #torn-companion-panel .tc-api-disclosure {
            width: 100%;
            border-collapse: collapse;
            font-size: 12px;
            color: inherit;
        }

        #torn-companion-panel .tc-api-disclosure th,
        #torn-companion-panel .tc-api-disclosure td {
            padding: 8px;
            border-bottom: 1px solid #475569;
            text-align: left;
            vertical-align: top;
        }

        #torn-companion-panel .tc-api-disclosure th {
            width: 35%;
            font-weight: 600;
        }

        #torn-companion-panel a {
            color: #93c5fd;
        }

        #torn-companion-panel .tc-resource {
    margin: 14px 0;
}

#torn-companion-panel .tc-resource-heading {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
}

#torn-companion-panel .tc-resource-heading span {
    font-variant-numeric: tabular-nums;
}

#torn-companion-panel .tc-resource-track {
    height: 12px;
    background: #0f172a;
    border-radius: 6px;
    overflow: hidden;
}

#torn-companion-panel .tc-resource-fill {
    height: 100%;
    border-radius: 6px;
}

#torn-companion-panel .tc-resource-energy {
    background: #22c55e;
}

#torn-companion-panel .tc-resource-nerve {
    background: #ef4444;
}

#torn-companion-panel .tc-resource-happy {
    background: #eab308;
}

#torn-companion-panel .tc-resource-life {
    background: #3b82f6;
}

#torn-companion-panel .tc-resource-overflow {
    background-image: repeating-linear-gradient(
        45deg,
        transparent,
        transparent 6px,
        rgba(255, 255, 255, 0.25) 6px,
        rgba(255, 255, 255, 0.25) 12px
    );
}

#torn-companion-panel .tc-resource small {
    display: block;
    margin-top: 4px;
    color: #cbd5e1;
}

#torn-companion-panel .tc-last-updated {
    font-size: 12px;
    color: #94a3b8;
    margin: 12px 0;
}

#torn-companion-panel [data-dashboard-status] {
    margin: 12px 0;
    overflow-wrap: anywhere;
}

#torn-companion-panel [data-player-resources] {
    margin-top: 16px;
}

#torn-companion-panel .tc-live-chain {
    padding: 12px;
    margin-bottom: 16px;
    background: #0f172a;
    border: 1px solid #475569;
    border-radius: 8px;
}

#torn-companion-panel .tc-live-chain h4 {
    margin: 0 0 10px;
    font-size: 14px;
}

#torn-companion-panel .tc-live-chain-value {
    font-size: 24px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    margin: 8px 0;
}

#torn-companion-panel .tc-live-chain small {
    display: block;
    color: #94a3b8;
}

#torn-companion-panel [data-chain-status] {
    overflow-wrap: anywhere;
}

#torn-companion-panel .tc-player-overview {
    padding-bottom: 16px;
    margin-bottom: 16px;
    border-bottom: 1px solid #475569;
}

#torn-companion-panel .tc-player-overview h3 {
    margin: 0 0 12px;
    font-size: 16px;
}

#torn-companion-panel [data-overview-status] {
    margin-bottom: 12px;
    font-size: 13px;
    overflow-wrap: anywhere;
}

#torn-companion-panel [data-overview-resources] {
    margin-top: 12px;
}

#torn-companion-panel .tc-overview-chain {
    padding: 12px;
    margin-top: 16px;
    background: #0f172a;
    border: 1px solid #475569;
    border-radius: 8px;
}

#torn-companion-panel .tc-overview-chain h4 {
    margin: 0 0 8px;
    font-size: 13px;
    color: #cbd5e1;
}

#torn-companion-panel .tc-overview-chain-value {
    font-size: 24px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    margin-bottom: 8px;
}

#torn-companion-panel .tc-overview-chain progress {
    display: block;
    width: 100%;
    height: 8px;
    accent-color: #a78bfa;
    margin-bottom: 8px;
}

#torn-companion-panel .tc-overview-chain small {
    display: block;
    color: #cbd5e1;
    font-size: 12px;
}

#torn-companion-panel [data-overview-updated] {
    margin: 12px 0 4px;
}

#torn-companion-panel [data-overview-updated]:empty {
    display: none;
}
    #torn-companion-panel .tc-automatic-settings {
    border-top: 1px solid #475569;
    margin-top: 16px;
    padding-top: 16px;
}

#torn-companion-panel .tc-automatic-settings h4 {
    margin: 0 0 12px;
    font-size: 14px;
}

#torn-companion-panel .tc-checkbox-label {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    cursor: pointer;
}

#torn-companion-panel .tc-checkbox-label input[type="checkbox"] {
    width: 20px;
    height: 20px;
    min-height: 20px;
    margin: 0;
    flex-shrink: 0;
    accent-color: #3b82f6;
}

#torn-companion-panel .tc-checkbox-label span {
    font-size: 13px;
    font-weight: 600;
}

#torn-companion-panel .tc-settings-description {
    color: #cbd5e1;
    font-size: 13px;
    line-height: 1.5;
}

#torn-companion-panel .tc-automatic-settings small {
    display: block;
    color: #94a3b8;
    font-size: 12px;
}

#torn-companion-panel [data-automatic-status] {
    font-size: 12px;
    margin-top: 10px;
}

#torn-companion-panel .tc-countdown {
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    color: #cbd5e1;
}

#torn-companion-panel .tc-countdown-complete {
    color: #94a3b8;
}

#torn-companion-panel .tc-resource-timers {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 4px 8px;
    margin-top: 4px;
}

#torn-companion-panel .tc-resource-next-tick {
    color: #86efac;
}

#torn-companion-panel .tc-resource-full-time {
    color: #94a3b8;
}
    #torn-companion-panel .tc-resource-timers {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 4px 8px;
    margin-top: 4px;
    font-size: 12px;
    color: #94a3b8;
}
    #torn-companion-panel .tc-cache-settings {
    margin-top: 16px;
    padding-top: 12px;
    border-top: 1px solid #475569;
}

#torn-companion-panel .tc-cache-settings h4 {
    margin: 0 0 12px;
}

#torn-companion-panel .tc-cache-option {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    cursor: pointer;
}

#torn-companion-panel .tc-cache-option input {
    width: 18px;
    height: 18px;
    min-height: 18px;
    flex-shrink: 0;
    margin: 0;
    accent-color: #22c55e;
}

#torn-companion-panel .tc-cache-settings p {
    font-size: 13px;
    margin: 8px 0;
}

#torn-companion-panel .tc-cache-settings small {
    display: block;
    color: #94a3b8;
    line-height: 1.5;
}

#torn-companion-panel .tc-cache-option:has(input:disabled) {
    opacity: 0.6;
    cursor: not-allowed;
}
    `;

    document.head.appendChild(style);
}

export function removeCompanionStyles(): void {
    document.getElementById(STYLE_ID)?.remove();
}