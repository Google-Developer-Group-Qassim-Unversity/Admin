/**
 * The API, as one module.
 *
 * `useApi()` in a client component, `serverApi()` in a route handler or server
 * component - two adapters over the same resources, differing only in where the
 * token comes from. Neither asks the caller for one.
 */
export { ApiRequestError, errorMessage, shouldContactSupport } from "@/lib/api/errors";
export { createRequester, type GetToken, type Requester } from "@/lib/api/request";
export { createApi, type Api, type CacheResetResponse, type EventsFilters } from "@/lib/api/resources";
export { useApi } from "@/lib/api/client";
