import { logger } from './logger';
import { getPageContext } from './navigation';
import { createCompanionPanel, removeCompanionPanel } from "../ui/components/companion-panel";
import { credentialMonitor, apiKeyService } from './api/credentials';
import { playerRefreshScheduler } from './player/player-refresh';
import {
    automaticRetrieval, AUTOMATIC_RETRIEVAL_STORAGE,
    AUTOMATIC_CONSENT_STORAGE, synchroniseAutomaticRetrieval
} from './api/automatic-retrieval';
import { playerData } from './player/player-data';
import { playerCache } from './player/cache/player-cache';
import {
    subscribePlayerCacheConsent, getCurrentPlayerCacheConsentGrantId,
    PLAYER_CACHE_CONSENT_STORAGE, synchronisePlayerCacheConsent
} from './player/cache/player-cache-consent';
import { clock } from './time/clock';
import { PlayerRefreshScheduler } from './player/player-refresh-scheduler';
import { hasPlayerDataModules } from './module-requirements';

export class Application {
    private initialised = false;

    private startupGeneration = 0;
    private unsubscribeCacheConsent: (() => void) | null = null;
    private unsubscribeAutomatic: (() => void) | null = null;
    private unsubscribeCacheExpiry: (() => void) | null = null;

    private readonly consentListenerIds: number[] = [];
    private readonly playerDataRequired = hasPlayerDataModules();

    private readonly handleVisibilityChange =
        (): void => {
            playerRefreshScheduler.wake();
        }

    private registerConsentListeners(): void {
        const keys = [
            AUTOMATIC_RETRIEVAL_STORAGE,
            AUTOMATIC_CONSENT_STORAGE,
            PLAYER_CACHE_CONSENT_STORAGE
        ];

        for (const key of keys) {
            try {
                const listenerId =
                    GM_addValueChangeListener(
                        key,
                        (_name, _oldValue, _newValue, remote) => {
                            if (!remote || !this.initialised) {
                                return;
                            }

                            playerData.clearCachedData();

                            if (key === PLAYER_CACHE_CONSENT_STORAGE

                            ) {
                                void synchronisePlayerCacheConsent();
                                return;
                            }

                            void synchroniseAutomaticRetrieval();
                        }
                    );
                this.consentListenerIds.push(listenerId);
            } catch {
                logger.warn("External consent monitoring unavailable.")
            } ''
        }
    }

    public initialise(): void {
        if (this.initialised) {
            logger.warn("Application already initialised.");
            return;
        }

        logger.info("Initialising application...");

        const pageContext = getPageContext();

        logger.debug("Page context:", pageContext);

        createCompanionPanel();

        try {
            credentialMonitor.start();
        } catch {
            logger.warn(
                "External credential monitoring unavailable."
            );
        }

        this.unsubscribeAutomatic =
            automaticRetrieval.subscribe((enabled, origin) => {
                if (!enabled || origin === "external") {
                    playerData.clearCachedData();
                }

                if (enabled && this.playerDataRequired) {
                    playerRefreshScheduler.resetSuspension();
                    playerRefreshScheduler.wake();

                }
            });

        if (this.playerDataRequired) {
            document.addEventListener(
                "visibilitychange",
                this.handleVisibilityChange
            );
        }

        this.registerConsentListeners();

        this.unsubscribeCacheConsent =
            subscribePlayerCacheConsent((enabled) => {
                if (
                    !enabled &&
                    playerData.getState().origin === "cache"
                ) {
                    playerData.clear();
                }
            });

        this.initialised = true;
        const generation = ++this.startupGeneration;

        if (this.playerDataRequired) {
            this.unsubscribeCacheExpiry =
                clock.subscribe(() => {
                    playerData.expireCachedData();
                });
        }

        void this.initialisePlayerData(generation);

        logger.info("Application initialisation complete.");
    }

    public destroy(): void {
        if (!this.initialised) {
            return;
        }

        logger.info("Destroying application...");

        try {
            credentialMonitor.stop();
        } catch {
            logger.warn(
                "Unable to stop credential monitoring."
            );
        }

        if (this.playerDataRequired) {
            playerRefreshScheduler.stop();
        }

        this.startupGeneration++;

        this.unsubscribeAutomatic?.();

        this.unsubscribeAutomatic = null;

        this.unsubscribeCacheConsent?.();
        this.unsubscribeCacheConsent = null;

        this.unsubscribeCacheExpiry?.();
        this.unsubscribeCacheExpiry = null;

        playerData.clear();

        document.removeEventListener(
            "visibilitychange",
            this.handleVisibilityChange
        );

        for (const listenerId of this.consentListenerIds) {
            try {
                GM_removeValueChangeListener(listenerId);
            } catch {
                logger.warn(
                    "Unable to stop consent monitoring."
                );
            }
        }
        this.consentListenerIds.length = 0;

        removeCompanionPanel();

        this.initialised = false;

        logger.info("Application destroyed.");
    }

    private async initialisePlayerData(
        generation: number
    ): Promise<void> {
        const isCurrent = () => (
            this.initialised &&
            generation === this.startupGeneration
        );

        try {
            await synchroniseAutomaticRetrieval();

            if (!isCurrent()) {
                return;
            }

            await synchronisePlayerCacheConsent();

            if (!isCurrent()) {
                return;
            }

            if (!this.playerDataRequired) {
                // Retain existing local cache maintenance,
                // without restoring player data into the application.
                await playerCache.load();

                return;
            }

            const key = apiKeyService.getKey();
            const revision = apiKeyService.getRevision();

            await playerData.restore(
                () => playerCache.load(),
                false,
                cached => (
                    isCurrent() &&
                    key !== null &&
                    key === apiKeyService.getKey() &&
                    revision === apiKeyService.getRevision() &&
                    getCurrentPlayerCacheConsentGrantId(
                        cached.snapshot.credentialFingerprint
                    ) === cached.snapshot.consentGrantId
                )
            );
        } catch {
            logger.warn(
                "Unable to restore cached player data."
            );
        }

        if (!isCurrent() || !this.playerDataRequired) {
            return;
        }

        playerRefreshScheduler.start();
    }
}