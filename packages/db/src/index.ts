import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export function createDb(url: string) {
  return drizzle({ client: postgres(url) });
}

export type Db = ReturnType<typeof createDb>;

export { schema };
