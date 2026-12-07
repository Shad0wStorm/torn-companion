import { logger } from './logger';
import { getPageContext } from './navigation';
import { createCompanionPanel, removeCompanionPanel } from "../ui/components/companion-panel";
import { credentialMonitor } from './api/credentials';

export class Application {
    private initialised = false;

    public initialise(): void {
        if (this.initialised) {
            logger.warn("Application already initialised.");
            return;
        }

        logger.info("Initialising application...");

        const pageContext = getPageContext();

        logger.debug("Page context:", pageContext);

        createCompanionPanel();

        try{
            credentialMonitor.start();
        } catch {
            logger.warn(
                "External credential monitoring unavailable."
            );
        }

        this.initialised = true;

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
        
        removeCompanionPanel();

        this.initialised = false;

        logger.info("Application destroyed.");
    }
}