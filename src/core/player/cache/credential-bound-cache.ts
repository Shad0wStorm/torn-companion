import type { PlayerBarsSnapshot, PlayerChainSnapshot } from "../../../types/torn-api";
import type { CachedPlayerSnapshot } from "../../../types/player-state";
import type { ExclusiveLock } from "../../concurrency/exclusive-lock";
import { PlayerSnapshotCache } from "./player-snapshot-cache";
import { PLAYER_CACHE_POLICIES } from "./player-cache-policies";
import { isConsentGrantId } from "../../api/consent-grant";

export interface CacheCredentials {
    getKey(): string | null;

    getRevision(): number;
}

export interface CacheCredentialContext {
    readonly fingerprint: string;

    readonly consentGrantId: string;

    readonly revision: number;

    readonly generation: number;
}

export interface CredentialBoundCacheDependencies {
    credentials: CacheCredentials;

    fingerprint(
        credential: string
    ): Promise<string>;

    hasConsent(): Promise<boolean>;

    getCurrentConsentGrantId(
        fingerprint: string
    ): string | null;

    maintenanceLock?: ExclusiveLock;

    cache: PlayerSnapshotCache;

    lock: ExclusiveLock;
}

export class CredentialBoundCache {
    private generation = 0;

    private readonly contexts =
        new WeakMap<CacheCredentialContext, string>();

    constructor(
        private readonly dependencies:
            CredentialBoundCacheDependencies
    ) { }

    public async captureContext():
        Promise<CacheCredentialContext | null> {

        try {
            const key =
                this.dependencies.credentials.getKey();

            const revision =
                this.dependencies.credentials.getRevision();

            const generation = this.generation;

            if (!key) {
                return null;
            }

            const fingerprint =
                await this.dependencies.fingerprint(key);

            const consentGrantId =
                this.dependencies.getCurrentConsentGrantId(
                    fingerprint
                );

            if (!isConsentGrantId(consentGrantId)) {
                return null;
            }

            const context: CacheCredentialContext =
                Object.freeze({
                    fingerprint,
                    consentGrantId,
                    revision,
                    generation
                });

            this.contexts.set(context, key);

            if (!this.canAccess(context)) {
                return null;
            }

            if (!await this.dependencies.hasConsent()) {
                return null;
            }

            if (!this.canAccess(context)) {
                return null;
            }

            return context;
        } catch {
            return null;
        }
    }

    private isCurrent(
        context: CacheCredentialContext
    ): boolean {
        try {
            const originalKey =
                this.contexts.get(context);

            return (
                originalKey !== undefined &&

                originalKey ===
                this.dependencies.credentials.getKey() &&

                context.revision ===
                this.dependencies.credentials.getRevision() &&

                context.generation === this.generation
            );
        } catch {
            return false;
        }
    }

    private canAccess(
        context: CacheCredentialContext
    ): boolean {
        try {
            return (
                this.isCurrent(context) &&

                isConsentGrantId(
                    context.consentGrantId
                ) &&

                this.dependencies.getCurrentConsentGrantId(
                    context.fingerprint
                ) === context.consentGrantId
            );
        } catch {
            return false;
        }
    }

    public async load():
        Promise<CachedPlayerSnapshot | null> {

        try {
            const context =
                await this.captureContext();

            if (!context) {
                return null;
            }

            if (
                !await this.dependencies.hasConsent()
            ) {
                return null;
            }

            const result =
                await this.dependencies.lock.runExclusive(
                    () => {
                        if (!this.canAccess(context)) {
                            return null;
                        }

                        if (!this.dependencies.cache.prune()) {
                            return null;
                        }

                        return this.dependencies.cache.load(
                            context.fingerprint,
                            context.consentGrantId
                        );
                    }
                );

            if (
                !await this.dependencies.hasConsent() ||
                !this.canAccess(context)
            ) {
                return null;
            }

            return result;
        } catch {
            return null;
        }
    }

    public async save(
        context: CacheCredentialContext,

        bars: PlayerBarsSnapshot,

        chain: PlayerChainSnapshot
    ): Promise<boolean> {
        try {
            if (!this.canAccess(context)) {
                return false;
            }

            if (
                !await this.dependencies.hasConsent()
            ) {
                return false;
            }

            const result =
                await this.dependencies.lock.runExclusive(
                    () => {
                        if (!this.canAccess(context)) {
                            return false;
                        }

                        return this.dependencies.cache.save({
                            schemaVersion:
                                PLAYER_CACHE_POLICIES.SCHEMA_VERSION,

                            credentialFingerprint:
                                context.fingerprint,
                            consentGrantId:
                                context.consentGrantId,

                            bars,

                            chain
                        });
                    }
                );

            return (
                result === true &&
                this.canAccess(context)
            );
        } catch {
            return false;
        }
    }

    public async invalidate(): Promise<boolean> {
    const generation = ++this.generation;

    const lock =
        this.dependencies.maintenanceLock ??
        this.dependencies.lock;

    try {
        const result = await lock.runExclusive(() => {
            if (generation !== this.generation) {
                return false;
            }

            return this.dependencies.cache.clearUnless(
                (snapshot) => {
                    return (
                        this.dependencies
                            .getCurrentConsentGrantId(
                                snapshot.credentialFingerprint
                            ) === snapshot.consentGrantId
                    );
                }
            );
        });

        return result === true;
    } catch {
        return false;
    }
}
}