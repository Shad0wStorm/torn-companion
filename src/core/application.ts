import { logger } from './logger';
import { getPageContext } from './navigation';
import { createCompanionPanel, removeCompanionPanel } from "../ui/components/companion-panel";
import { credentialMonitor } from './api/credentials';
import { playerRefreshScheduler } from './player/player-refresh';
import { automaticRetrieval, AUTOMATIC_RETRIEVAL_STORAGE } from './api/automatic-retrieval';

export class Application {
    private initialised = false;

    private unsubscribeAutomatic:
        (() => void) | null = null;

    private automaticListenerId:
        number | null = null;

    private readonly handleVisibilityChange =
        (): void => {
            playerRefreshScheduler.wake();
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
            automaticRetrieval.subscribe(enabled => {
                if (enabled) {
                    playerRefreshScheduler.resetSuspension();

                    playerRefreshScheduler.wake();
                }
            });

        document.addEventListener(
            "visibilitychange",
            this.handleVisibilityChange
        );

        try {
            this.automaticListenerId =
                GM_addValueChangeListener(
                    AUTOMATIC_RETRIEVAL_STORAGE,
                    (_name, _oldValue, _newValue, remote) => {
                        if (remote) {
                            playerRefreshScheduler.wake();
                        }
                    }
                );
        } catch {
            logger.warn(
                "External preference monitoring unavailable."
            );
        }

        this.initialised = true;
        playerRefreshScheduler.start();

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

        playerRefreshScheduler.stop();

        this.unsubscribeAutomatic?.();

        this.unsubscribeAutomatic = null;

        document.removeEventListener(
            "visibilitychange",
            this.handleVisibilityChange
        );

        if (this.automaticListenerId !== null) {
            try {
                GM_removeValueChangeListener(
                    this.automaticListenerId
                );
            } catch {
                logger.warn(
                    "Unable to stop preference monitoring."
                );
            }

            this.automaticListenerId = null;
        }

        removeCompanionPanel();

        this.initialised = false;

        logger.info("Application destroyed.");
    }
}