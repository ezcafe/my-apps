import assert from "node:assert/strict";
import { it } from "node:test";
import { buildSchema, parse, validate } from "graphql";
import { moneyTypeDefs } from "@/lib/graphql/money-typeDefs";
import { MONEY_PARSE_CSV_MUTATION } from "@/lib/money-gql-documents";

it("requests the parsed CSV headers and rows from the Money schema", () => {
  const document = parse(MONEY_PARSE_CSV_MUTATION);
  assert.deepEqual(
    validate(buildSchema(moneyTypeDefs), document).map((error) => error.message),
    [],
  );
  const [operation] = document.definitions;
  assert.ok(operation.kind === "OperationDefinition");
  const [result] = operation.selectionSet.selections;
  assert.ok(result.kind === "Field");
  assert.deepEqual(result.selectionSet?.selections.map((field) =>
    field.kind === "Field" ? field.name.value : null,
  ), ["headers", "rows"]);
});
