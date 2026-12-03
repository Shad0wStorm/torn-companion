import { ApiError } from "./api-error";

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
        GM_xmlhttpRequest({
            method: "GET",
            url,

            headers: {
                "Authorization": `ApiKey ${apiKey}`,
                "Accept": "application/json"
            },

            anonymous: true,
            timeout: 15_000,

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
            }
        });
    });
};