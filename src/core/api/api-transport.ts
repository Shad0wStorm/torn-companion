import { ApiError } from "./api-error";
import { API_POLICIES } from "./api-policies";

export interface TransportResponse {
    status: number;
    body: string;
}

export type ApiTransport = (
    url: string,
    apiKey: string
) => Promise<TransportResponse>;

export const userscriptTransport: ApiTransport = (
    url, apiKey
) => {
    return new Promise((resolve, reject) => {
        const destination = new URL(url);

        if (
            destination.origin !== "https://api.torn.com" ||
            !destination.pathname.startsWith("/v2/") ||
            destination.username !== "" ||
            destination.password !== ""
        ) {
            reject(
                new ApiError("Unapproved API destination.")
            );
            return;
        }
        
        GM_xmlhttpRequest({
            method: "GET",
            url,

            headers: {
                "Authorization": `ApiKey ${apiKey}`,
                "Accept": "application/json"
            },

            anonymous: true,
            timeout: API_POLICIES.NETWORK_TIMEOUT_MS,

            onload: response => {
                resolve({
                    status: response.status,
                    body: response.responseText
                });
            },

            onerror: () => {
                reject(
                    new ApiError("Unable to reach the torn API.")
                );
            },

                      ontimeout: () => {
                reject(
                    new ApiError("The Torn API request timed out.")
                );
            },

            onabort: () => {
                reject(
                    new ApiError("The API request was cancelled.")
                );
            },

            redirect: "error",
        });
    });
};