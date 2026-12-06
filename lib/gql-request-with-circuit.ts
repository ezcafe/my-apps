import { ClientError, GraphQLClient } from "graphql-request";
import { graphqlRequestHeaders } from "@/lib/gql-request-headers";
import {
  isRequestCircuitOpen,
  recordRequestFailure,
  recordRequestSuccess,
} from "@/lib/request-circuit";
import {
  isPersistentRequestError,
  requestCircuitOpenError,
  toUserFacingError,
} from "@/lib/user-facing-error";

/** GraphQL fetch that skips the network after repeated persistent session errors. */
async function withRequestCircuit<T>(
  context: string,
  signal: AbortSignal | undefined,
  request: () => Promise<T>,
): Promise<T> {
  signal?.throwIfAborted();
  if (isRequestCircuitOpen()) throw requestCircuitOpenError();

  try {
    const result = await request();
    signal?.throwIfAborted();
    recordRequestSuccess();
    return result;
  } catch (error) {
    if (signal?.aborted) throw error;
    if (isPersistentRequestError(error)) recordRequestFailure();
    throw toUserFacingError(context, error);
  }
}

export async function graphqlRequestWithCircuit<T extends Record<string, unknown>>(
  context: string,
  endpoint: string,
  document: string,
  variables?: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  return withRequestCircuit(context, signal, async () => {
    const client = new GraphQLClient(endpoint, {
      credentials: "include",
      headers: await graphqlRequestHeaders(),
    });
    return client.request<T>({ document, variables, signal });
  });
}

export async function graphqlRequestWithPartialData<T>(
  context: string,
  endpoint: string,
  query: string,
  variables: Record<string, unknown>,
  signal: AbortSignal,
  hasData: (data: T | undefined) => boolean,
) {
  return withRequestCircuit(context, signal, async () => {
    const client = new GraphQLClient(endpoint, {
      credentials: "include",
      headers: await graphqlRequestHeaders(),
      errorPolicy: "all",
    });
    const response = await client.rawRequest<T>({ query, variables, signal });
    if (!hasData(response.data)) {
      throw new ClientError({ ...response }, { query, variables });
    }
    return response;
  });
}
