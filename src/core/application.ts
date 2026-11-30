import { logger } from './logger';
import { getPageContext } from './navigation';
import {
    createStatusIndicator,
    removeStatusIndicator
} from '../ui/components/status-indicator';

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

        createStatusIndicator();

        this.initialised = true;

        logger.info("Application initialisation complete.");
    }

    public destroy(): void {
        if (!this.initialised) {
            return;
        }

        logger.info("Destroying application...");

        removeStatusIndicator();

        this.initialised = false;

        logger.info("Application destroyed.");
    }
}