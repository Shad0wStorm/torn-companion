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