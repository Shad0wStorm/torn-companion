export interface TravelInput {
    purchasePrice: number;
    sellingPrice: number;
    quantity: number;
    travelMinutes: number;
}

export interface TravelResult {
    investment: number;
    revenue: number;
    profit: number;
    profitPerItem: number;
    profitPerHour: number;
    returnOnInvestment: number | null;
}

export function calculateTravelProfit(
    input: TravelInput
): TravelResult {
    const {
        purchasePrice,
        sellingPrice,
        quantity,
        travelMinutes
    } = input;

    const values = [
        purchasePrice,
        sellingPrice,
        quantity,
        travelMinutes
    ];

    if (values.some(value => !Number.isFinite(value))) {
        throw new RangeError("All values must be valid numbers.");
    }

    if (purchasePrice < 0 || sellingPrice < 0) {
        throw new RangeError("Prices cannot be negative.");
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new RangeError(
            "Quantity must be a positive whole number."
        );
    }

    if (travelMinutes <= 0) {
        throw new RangeError(
            "Travel duration must be greater than zero."
        );
    }

    const investment = purchasePrice * quantity;
    const revenue = sellingPrice * quantity;
    const profit = revenue - investment;

    return {
        investment,
        revenue,
        profit,
        profitPerItem: sellingPrice - purchasePrice,
        profitPerHour: profit / (travelMinutes / 60),
        returnOnInvestment: investment > 0
            ? (profit / investment) * 100
            : null
    };
}