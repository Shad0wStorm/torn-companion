export interface PageContext {
    url: string;
    pathname: string;
    search: string;
    hash: string;
    page: string;
}

export function getPageContext(): PageContext {
    const { href, pathname, search, hash } = window.location;

    const page = pathname
        .split("/")
        .filter(Boolean)
        .pop()
        ?.replace(/\.php$/, "") || "home";

    return {
        url: href,
        pathname,
        search,
        hash,
        page
    };
}