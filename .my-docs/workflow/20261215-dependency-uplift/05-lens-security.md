# Lens

**Lens:** security  
**Result:** clean

## Findings

The fix keeps request ID ownership on the server. Both Yoga instances disable their automatic request ID middleware. The request context creates a UUID and stores it in response headers; error extensions use that same value. Handler header merging replaces any Yoga response value with the context value. Regression tests send absent and untrusted inbound IDs to both routes and assert the returned UUID is server-minted and matches the error extension. No critical or major security finding remains.

| Area | Result | Evidence |
|---|---|---|
| Trust boundary for request IDs | Pass | Inbound IDs are not returned as response IDs; tests cover untrusted values on both handlers. |
| Header and error correlation | Pass | `out.set` preserves one response ID, matching `extensions.requestId`; focused and standalone tests passed. |
| Authorization and data access | Pass | Existing auth, CSRF, rate limits and RLS paths are not altered by this fix. |
| GraphQL abuse controls | Pass | Prior standalone tests cover query limits, production introspection, and error masking. |

## OWASP Top 10

| Category | Result | Note |
|---|---|---|
| A01 Broken Access Control | Pass | Request ID fix does not alter authorization; existing RLS/auth coverage remains. |
| A02 Cryptographic Failures | N/A | No cryptography or sensitive-data storage changes. |
| A03 Injection | Pass | No new query interpolation or unsafe input handling. |
| A04 Insecure Design | Pass | Server owns correlation IDs and uses one value across header and error extension. |
| A05 Security Misconfiguration | Pass | Existing supply-chain and production GraphQL controls remain unchanged. |
| A06 Vulnerable and Outdated Components | Pass | Dependency updates and cutoff audit remain in force. |
| A07 Identification and Authentication Failures | Pass | No auth behavior change; untrusted request ID is not accepted as identity. |
| A08 Software and Data Integrity Failures | Pass | No change to dependency or persistence integrity boundaries. |
| A09 Security Logging and Monitoring Failures | Pass | Single request ID consistently correlates response and GraphQL error. |
| A10 Mishandling of Exceptional Conditions | Pass | Existing Yoga error behavior tests remain; fix does not expose internals. |

Remaining verification risk is outside this fix: test-lite records a failed 0056 fixture setup and a blocked reminders suite.
