Result: clean

# API lens

**Lens:** api

| Check | Evidence |
| --- | --- |
| GraphQL shape | Distribution and Insights still take `AnalyticsFiltersInput!` and return their existing JSON payloads. The implementation normalizes the saved timezone name inside the analytics service. |
| Workspace and validation | Both resolvers still resolve the workspace and validate filters before querying. The normalized timezone is cached under the existing workspace-scoped key. |
| Errors and transport | The resolver error mapping still uses the existing response shape. The authenticated December regression checks both fields for payloads and checks that the GraphQL response contains no errors. [GraphQL response format](https://graphql.org/learn/response/). |
| Picker data | Inline search filters options already supplied to the controls. Existing caller values and lookup endpoints remain the same. |
| Mutations and pagination | This change adds no endpoint or mutation and changes no pagination contract. |

## Findings

No Critical or Major API contract findings.
