import { graphqlRequestWithCircuit, graphqlRequestWithPartialData } from "@/lib/gql-request-with-circuit";

/** graphql-request resolves the endpoint with `new URL()`; relative paths throw in the browser without a base. */
function resolveMoneyGraphQLEndpoint(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return new URL("/api/graphql", window.location.origin).href;
  }
  const fromPublic = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? "";
  if (fromPublic) return `${fromPublic}/api/graphql`;
  if (process.env.VERCEL_URL)
    return `https://${process.env.VERCEL_URL}/api/graphql`;
  return "http://127.0.0.1:3000/api/graphql";
}

export async function moneyGraphQLRequest<T extends Record<string, unknown>>(
  document: string,
  variables?: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  return graphqlRequestWithCircuit<T>(
    "moneyGraphQLRequest",
    resolveMoneyGraphQLEndpoint(),
    document,
    variables,
    signal,
  );
}


export function moneyGraphQLRequestWithPartialData<T>(
  query: string,
  variables: Record<string, unknown>,
  signal: AbortSignal,
  hasData: (data: T | undefined) => boolean,
) {
  return graphqlRequestWithPartialData(
    "moneyGraphQLRequest",
    resolveMoneyGraphQLEndpoint(),
    query,
    variables,
    signal,
    hasData,
  );
}
