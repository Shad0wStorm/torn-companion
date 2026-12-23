const currencyformatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
});

export function formatCurrency(value: number): string {
    return currencyformatter.format(value);
}

export function formatNumber(value: number): string {
    return value.toLocaleString("en-US");
}

export function formatPercentage(value: number): string {
    return `${value.toFixed(1)}%`;
}

export function formatDuration(
    totalSeconds: number
): string {
    if (
        !Number.isFinite(totalSeconds) ||
        totalSeconds < 0
    ) {
        throw new Error("Invalid duration.");
    }

    const seconds = Math.floor(totalSeconds);

    const days = Math.floor(seconds / 86400);

    const hours = Math.floor(
        (seconds % 86400) / 3600
    );

    const minutes = Math.floor(
        (seconds % 3600) / 60
    );

    const remainingSeconds = seconds % 60;

    const pad = (value: number): string =>
        String(value).padStart(2, "0");

    if (days > 0) {
        return `${days}d ${pad(hours)}:${pad(minutes)}:${pad(remainingSeconds)}`;
    }

    if (hours > 0) {
        return `${pad(hours)}:${pad(minutes)}:${pad(remainingSeconds)}`;
    }

    return `${pad(minutes)}:${pad(remainingSeconds)}`;
}