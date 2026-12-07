import type { CompanionTool } from "../types/tools";
import { disposeComponent } from "../ui/components/component-lifecycle";

interface CachedToolView {
    element: HTMLElement;
    requiresCredentials: boolean;
}

export class ToolViewCache {
    private readonly views = 
        new Map<string, CachedToolView>();

    public get(tool: CompanionTool): HTMLElement {
        const existing = this.views.get(tool.id);

        if (existing) {
            return existing.element;
        }

        const element = tool.render();

        this.views.set(tool.id, {
            element,
            requiresCredentials:
                tool.requiresCredentials === true
        });

        return element;
    }

    public has(toolId: string): boolean {
        return this.views.has(toolId);
    }

    public invalidate(toolId: string): void {
    const view = this.views.get(toolId);

    if (!view) {
        return;
    }

    disposeComponent(view.element);

    view.element.remove();

    this.views.delete(toolId);
}

    public invalidateCredentialViews():void {
        for (const [id, view] of this.views) {
            if (view.requiresCredentials) {
                this.invalidate(id);
            }
        }
    }

    public clear(): void {
        for (const id of this.views.keys()) {
            this.invalidate(id);
        }
    }

    public get size(): number {
        return this.views.size;
    }
}