import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import type { AppRouterClient } from "../../api";

export const PERSONA_KEY = "cyrus-persona";

export function getPersonaId(): string | null {
  try {
    return localStorage.getItem(PERSONA_KEY);
  } catch {
    return null;
  }
}

export function setPersonaId(id: string) {
  localStorage.setItem(PERSONA_KEY, id);
}

const link = new RPCLink({
  url: `${window.location.origin}/api/rpc`,
  headers: () => {
    const id = getPersonaId();
    return id ? { "x-persona-id": id } : {};
  },
});

/** Direct typed client: await client.ping() */
export const client: AppRouterClient = createORPCClient(link);

/** TanStack Query helpers: useQuery(orpc.ping.queryOptions()) */
export const orpc = createTanstackQueryUtils(client);
