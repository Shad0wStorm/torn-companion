import type {
    PersistentPlayerSnapshot,
    PlayerSnapshotFreshness,
    CachedPlayerSnapshot
} from "../../../types/player-state";
import { isCredentialFingerprint, isPersistentPlayerSnapshot } from "./player-snapshot-validator";
import { PLAYER_CACHE_POLICIES } from
    "./player-cache-policies";
import { sanitisePlayerSnapshot } from "./player-snapshot-sanitiser";
import { isConsentGrantId } from "../../api/consent-grant";

export function getSnapshotAge(
    snapshot: Pick<PersistentPlayerSnapshot, "bars" | "chain">,
    now: number = Date.now()
): number {
    const barsFetchedAt =
        snapshot.bars.fetchedAt;

    const chainFetchedAt =
        snapshot.chain.fetchedAt;

    if (
        !Number.isSafeInteger(now) ||
        !Number.isSafeInteger(barsFetchedAt) ||
        !Number.isSafeInteger(chainFetchedAt) ||
        now < 0 ||
        barsFetchedAt < 0 ||
        chainFetchedAt < 0 ||
        barsFetchedAt > now ||
        chainFetchedAt > now
    ) {
        throw new Error(
            "Invalid player snapshot timestamp."
        );
    }

    const oldestTimestamp = Math.min(
        barsFetchedAt,
        chainFetchedAt
    );

    return now - oldestTimestamp;
}

export function getSnapshotFreshness(
    ageMs: number
): PlayerSnapshotFreshness {
    if (
        !Number.isFinite(ageMs) ||
        ageMs < 0
    ) {
        throw new Error(
            "Invalid player snapshot age."
        );
    }

    if (
        ageMs >=
        PLAYER_CACHE_POLICIES.MAX_AGE_MS
    ) {
        return "expired";
    }

    if (
        ageMs >=
        PLAYER_CACHE_POLICIES.FRESHNESS_MS
    ) {
        return "stale";
    }

    return "fresh";
}

export interface PlayerSnapshotStorage {
    read(): unknown;

    write(
        snapshot: PersistentPlayerSnapshot
    ): void;

    remove(): void;
}

export class PlayerSnapshotCache {
    constructor(
        private readonly storage:
            PlayerSnapshotStorage,

        private readonly now:
            () => number = () => Date.now()
    ) { }

    public load(
        credentialFingerprint: string,
        consentGrantId: string
    ): CachedPlayerSnapshot | null {
        if (
            !isCredentialFingerprint(
                credentialFingerprint
            ) ||
            !isConsentGrantId(
                consentGrantId
            )
        ) {
            return null;
        }

        try {
            const stored = this.storage.read();

            if (
                !isPersistentPlayerSnapshot(stored)
            ) {
                return null;
            }

            if (
                stored.credentialFingerprint !==
                credentialFingerprint ||

                stored.consentGrantId !==
                consentGrantId
            ) {
                return null;
            }

            const ageMs = getSnapshotAge(
                stored,
                this.now()
            );

            const freshness =
                getSnapshotFreshness(ageMs);

            if (freshness === "expired") {
                return null;
            }

            return {
                snapshot: sanitisePlayerSnapshot(stored),

                freshness,

                ageMs
            };
        } catch {
            return null;
        }
    }

    public save(
        snapshot: PersistentPlayerSnapshot
    ): boolean {
        try {
            if (!isPersistentPlayerSnapshot(snapshot)) {
                return false;
            }

            const now = this.now();

            const ageMs = getSnapshotAge(
                snapshot,
                now
            );

            if (
                getSnapshotFreshness(ageMs) !== "fresh"
            ) {
                return false;
            }

            if (!this.prune()) {
                return false;
            }

            const existing = this.storage.read();

            if (
                isPersistentPlayerSnapshot(existing) &&

                existing.credentialFingerprint ===
                    snapshot.credentialFingerprint &&
                
                existing.consentGrantId ===
                    snapshot.consentGrantId
            ) {
                const existingAge =
                    getSnapshotAge(existing, now);

                if (existingAge < ageMs) {
                    return false;
                }
            }

            this.storage.write(
                sanitisePlayerSnapshot(snapshot)
            );

            return true;
        } catch {
            return false;
        }
    }

    public prune(): boolean {
        try {
            const stored = this.storage.read();

            if (stored === null || stored === undefined) {
                return true;
            }

            if (!isPersistentPlayerSnapshot(stored)) {
                return this.clear();
            }

            let ageMs: number;

            try {
                ageMs = getSnapshotAge(
                    stored,
                    this.now()
                );
            } catch {
                return this.clear();
            }

            if (
                getSnapshotFreshness(ageMs) === "expired"
            ) {
                return this.clear();
            }

            return true;
        } catch {
            return false;
        }
    }

    public clear(): boolean {
        try {
            this.storage.remove();

            return true;
        } catch {
            return false;
        }
    }

    public clearUnless(
        preserve: (
            snapshot: PersistentPlayerSnapshot
        ) => boolean
    ): boolean {
        try {
            const stored = this.storage.read();

            if (
                stored === null ||
                stored === undefined
            ) {
                return true;
            }

            if (
                isPersistentPlayerSnapshot(stored) &&
                preserve(stored)
            ) {
                return true;
            }

            return this.clear();
        } catch {
            return false;
        }
    }
}