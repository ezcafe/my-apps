import { customType } from "drizzle-orm/pg-core";
import { checkedMinor } from "../../lib/money-minor";

export const safeMinor = customType<{ data: number; driverData: string }>({
  dataType: () => "bigint",
  fromDriver: (value) => checkedMinor(value, "stored"),
  toDriver: (value) => String(checkedMinor(value)),
});
