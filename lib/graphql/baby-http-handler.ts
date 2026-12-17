import { resolveRequestAuth, type ResolvedRequestAuth } from "@/lib/api-auth";
import { forbidden, rateLimited } from "@/lib/api-http";
import { handleBabyGraphQL } from "@/lib/graphql/baby-yoga";
import { assertSessionMutationCsrf } from "@/lib/request-guards";
import { enforceRateLimit } from "@/lib/rate-limit";

const graphqlRpm = Number(process.env.BABY_GRAPHQL_RPM ?? process.env.MONEY_GRAPHQL_RPM ?? 60);

function mergeResponseHeaders(response: Response, extra: Headers): Response {
  const out = new Headers(response.headers);
  extra.forEach((value, key) => {
    if (key.toLowerCase() === "x-request-id") {
      out.set(key, value);
    } else {
      out.append(key, value);
    }
  });
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: out,
  });
}

export async function handleBabyGraphQLHttp(request: Request): Promise<Response> {
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "POST" },
    });
  }

  const auth: ResolvedRequestAuth = await resolveRequestAuth(request);
  const hasCookie = Boolean(request.headers.get("cookie")?.trim());
  if (
    !assertSessionMutationCsrf(request, {
      authMethod: auth.method,
      hasCookie,
    })
  ) {
    return forbidden("Cross-origin request blocked");
  }

  const allowed = await enforceRateLimit({
    name: "graphql-baby",
    request,
    userKey: auth.userSub,
    points: graphqlRpm,
    durationSeconds: 60,
  });
  if (!allowed) {
    return rateLimited();
  }

  const responseHeaders = new Headers();
  const response = await handleBabyGraphQL(request, responseHeaders, auth);
  return mergeResponseHeaders(response, responseHeaders);
}
