import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import argon2 from "argon2";
import * as schema from "../src/lib/db/schema";

const connectionString = process.env.DATABASE_URL || "postgres://storyboard:storyboard@localhost:5432/storyboard";

async function seed() {
  const client = postgres(connectionString, { max: 1 });
  const db = drizzle(client, { schema });

  const defaultPassword = process.env.MASTER_PASSWORD || "storyboard";
  const passwordHash = await argon2.hash(defaultPassword);

  const [user] = await db
    .insert(schema.users)
    .values({ passwordHash })
    .onConflictDoNothing()
    .returning();

  if (!user) {
    const [existing] = await db.select().from(schema.users).limit(1);
    console.log("User already exists:", existing.id);

    const [project] = await db
      .insert(schema.projects)
      .values({
        userId: existing.id,
        name: "Demo Project",
        slug: "demo-project",
      })
      .onConflictDoNothing()
      .returning();

    if (project) {
      console.log("Created project:", project.id, project.name);
    } else {
      console.log("Projects already exist");
    }

    await client.end();
    return;
  }

  console.log("Created user:", user.id);

  const [project] = await db
    .insert(schema.projects)
    .values({
      userId: user.id,
      name: "Demo Project",
      slug: "demo-project",
    })
    .returning();

  console.log("Created project:", project.id, project.name);
  console.log(`\nLogin with password: ${defaultPassword}`);

  await client.end();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
