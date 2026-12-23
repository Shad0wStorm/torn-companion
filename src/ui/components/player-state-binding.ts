import { playerData } from
    "../../core/player/player-data";

import { registerComponentCleanup } from
    "./component-lifecycle";

import type { PlayerDataState } from
    "../../types/player-state";

export function bindPlayerState(
    element: HTMLElement,
    render: (state: PlayerDataState) => void
): void {
    const unsubscribe =
        playerData.subscribe(render);

    registerComponentCleanup(
        element,
        unsubscribe
    );

    render(playerData.getState());
}