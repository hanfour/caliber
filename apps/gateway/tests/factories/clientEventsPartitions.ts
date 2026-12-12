import { sql } from "drizzle-orm";
import type { Database } from "@caliber/db";

/**
 * Create the client_events partitions for the current UTC month and the next
 * one (so a run that crosses a month boundary still has a partition).
 *
 * Migration 0013 only ships partitions for 2026-05 through 2026-08. In
 * production the API server rolls later months forward
 * (apps/api/src/services/clientEventsPartitions.ts), which the gateway
 * cannot import, so this mirrors its CREATE statement.
 * client_events.ingested_at defaults to now(), so a suite that inserts
 * events needs this, or Postgres rejects the insert with "no partition of
 * relation client_events found for row".
 */
export async function ensureCurrentClientEventsPartitions(
  db: Database,
  now: Date = new Date(),
): Promise<void> {
  for (let i = 0; i <= 1; i += 1) {
    const start = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1),
    );
    const end = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i + 1, 1),
    );
    const month = String(start.getUTCMonth() + 1).padStart(2, "0");
    const name = `client_events_${start.getUTCFullYear()}_${month}`;
    // Partition bounds must be literals (no bind parameters). Both values
    // come from the date math above, never from input.
    await db.execute(
      sql.raw(
        `CREATE TABLE IF NOT EXISTS "${name}" PARTITION OF "client_events" ` +
          `FOR VALUES FROM ('${start.toISOString()}') TO ('${end.toISOString()}')`,
      ),
    );
  }
}
