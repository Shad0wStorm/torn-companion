export interface CompanionTool {
    id: string;
    name: string;
    description: string;
    icon: string;
    category: 
        |   "calculator" 
        |   "tracker" 
        |   "utility"
        |   "settings";
    render: () => HTMLElement;
    requiresCredentials?: boolean;
}