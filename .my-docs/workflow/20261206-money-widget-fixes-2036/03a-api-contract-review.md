clean

## Summary cache policy

- The proposed field-level cache setting preserves GraphQL operation names, fields, variables, response shape, workspace access, and filter evaluation.
- An isolated probe with the installed Yoga plugin sent the same summary query before an add, after the add, and after an edit. With the current 45-second TTL, the responses were 0, 0, 0 and the resolver ran once. With a zero TTL they were 0, 1, 3 and the resolver ran three times. A second query with a 45-second TTL still read once across the same mutations.
- The client already invalidates the Money query group after successful saves. Keep regression coverage for both add and edit so it checks that the same summary request gets fresh data without a reload.
- Each summary refetch runs the existing resolver. The scope is one field and no database or authentication change is required. [GraphQL Yoga response caching](https://the-guild.dev/graphql/yoga-server/docs/features/response-caching)
