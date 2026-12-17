# Lens

**Lens:** api  
**Result:** clean

## Findings

The Yoga request ID fix preserves the public GraphQL response contract and closes the duplicate header issue. Both Yoga instances disable their built-in request ID generation, leaving the handler-owned ID as the single source. Header merge uses `set` only for `x-request-id` and retains append behavior for multi-value headers. Regression tests exercise both endpoints with absent and untrusted inbound IDs and assert that the response header is one UUID matching the GraphQL error extension.

| Check | Result | Evidence |
|---|---|---|
| Stable response and error contract | Clean | Focused tests and standalone Yoga checks confirm request ID correlation and supported `onError` behavior. |
| Status codes and validation | Clean | Standalone matrix covers omitted, `PROPAGATE`, `HALT`, `NULL`, and invalid `onError` values. |
| Error disclosure | Clean | Prior standalone checks cover production masking, query limits, and introspection. No new error details are exposed by the fix. |
| Header semantics | Clean | `x-request-id` is replaced with the trusted request-context value; `Server-Timing` and other multi-value headers continue to append. |
| Regression coverage | Clean | Red tests reproduced duplicate IDs on both routes; focused suite and ten standalone checks passed after the fix. |

The broader test-lite rerun remains incomplete. Its log records a failed dedicated 0056 fixture and a blocked clean reminders suite. These do not indicate an API contract regression, but full verification remains pending.
