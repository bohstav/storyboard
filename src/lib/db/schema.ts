import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  integer,
  bigint,
  decimal,
  pgEnum,
  index,
  jsonb,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const generationStatusEnum = pgEnum("generation_status", [
  "queued",
  "submitted",
  "polling",
  "succeeded",
  "failed",
  "cancelled",
]);

export const assetKindEnum = pgEnum("asset_kind", [
  "reference_image",
  "prompt_fragment",
  "character",
  "style_ref",
]);

// --- Users (single row, the founder) ---

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  passwordHash: text("password_hash").notNull(),
  kieApiKey: text("kie_api_key"),
  settingsJson: jsonb("settings_json").default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// --- Projects ---

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    coverGenerationId: uuid("cover_generation_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [
    index("projects_user_id_idx").on(t.userId),
    index("projects_slug_idx").on(t.slug),
  ]
);

// --- Generations ---

export const generations = pgTable(
  "generations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    idempotencyKey: uuid("idempotency_key").defaultRandom().notNull().unique(),
    prompt: text("prompt").notNull(),
    negativePrompt: text("negative_prompt"),
    modelId: text("model_id").notNull(),
    aspectRatio: text("aspect_ratio").notNull().default("1:1"),
    quality: text("quality").notNull().default("1K"),
    batchSize: integer("batch_size").notNull().default(4),
    seed: bigint("seed", { mode: "bigint" }),
    extraParamsJson: jsonb("extra_params_json"),
    referenceImageIds: jsonb("reference_image_ids").default([]),
    kieTaskId: text("kie_task_id"),
    status: generationStatusEnum("status").notNull().default("queued"),
    costUsd: decimal("cost_usd", { precision: 10, scale: 4 }),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [
    index("generations_project_id_idx").on(t.projectId),
    index("generations_user_id_idx").on(t.userId),
    index("generations_status_idx").on(t.status),
    index("generations_created_at_idx").on(t.createdAt),
    index("generations_kie_task_id_idx").on(t.kieTaskId),
  ]
);

// --- Generated Images ---

export const generatedImages = pgTable(
  "generated_images",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    generationId: uuid("generation_id")
      .notNull()
      .references(() => generations.id),
    storageKey: text("storage_key").notNull(),
    thumbnailKey: text("thumbnail_key").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    fileSizeBytes: integer("file_size_bytes").notNull(),
    kieUrlOriginal: text("kie_url_original"),
    sequenceIndex: integer("sequence_index"),
    sceneRole: text("scene_role"),
    parentImageId: uuid("parent_image_id"),
    isFavorited: boolean("is_favorited").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [
    index("generated_images_generation_id_idx").on(t.generationId),
    index("generated_images_parent_image_id_idx").on(t.parentImageId),
  ]
);

// --- Assets (reference images, prompt fragments, etc.) ---

export const assets = pgTable(
  "assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    projectId: uuid("project_id").references(() => projects.id),
    kind: assetKindEnum("kind").notNull(),
    name: text("name").notNull(),
    content: text("content").notNull(),
    tags: jsonb("tags").default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [
    index("assets_user_id_idx").on(t.userId),
    index("assets_project_id_idx").on(t.projectId),
    index("assets_kind_idx").on(t.kind),
  ]
);

// --- Cost Ledger ---

export const costLedger = pgTable(
  "cost_ledger",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    generationId: uuid("generation_id")
      .notNull()
      .references(() => generations.id),
    amountUsd: decimal("amount_usd", { precision: 10, scale: 4 }).notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
    monthBucket: text("month_bucket").notNull(),
  },
  (t) => [
    index("cost_ledger_user_id_idx").on(t.userId),
    index("cost_ledger_month_bucket_idx").on(t.monthBucket),
    index("cost_ledger_generation_id_idx").on(t.generationId),
  ]
);

// --- Sequences (Phase 2 reserved) ---

export const sequences = pgTable(
  "sequences",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id),
    name: text("name").notNull(),
    targetFormat: text("target_format"),
    frames: jsonb("frames").default([]),
    kieVideoTaskId: text("kie_video_task_id"),
    status: text("status"),
    videoStorageKey: text("video_storage_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("sequences_project_id_idx").on(t.projectId)]
);

// --- Relations ---

export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  generations: many(generations),
  assets: many(assets),
  costEntries: many(costLedger),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  user: one(users, { fields: [projects.userId], references: [users.id] }),
  generations: many(generations),
  assets: many(assets),
  sequences: many(sequences),
}));

export const generationsRelations = relations(generations, ({ one, many }) => ({
  project: one(projects, { fields: [generations.projectId], references: [projects.id] }),
  user: one(users, { fields: [generations.userId], references: [users.id] }),
  images: many(generatedImages),
  costEntries: many(costLedger),
}));

export const generatedImagesRelations = relations(generatedImages, ({ one }) => ({
  generation: one(generations, {
    fields: [generatedImages.generationId],
    references: [generations.id],
  }),
  parentImage: one(generatedImages, {
    fields: [generatedImages.parentImageId],
    references: [generatedImages.id],
  }),
}));

export const assetsRelations = relations(assets, ({ one }) => ({
  user: one(users, { fields: [assets.userId], references: [users.id] }),
  project: one(projects, { fields: [assets.projectId], references: [projects.id] }),
}));

export const costLedgerRelations = relations(costLedger, ({ one }) => ({
  user: one(users, { fields: [costLedger.userId], references: [users.id] }),
  generation: one(generations, {
    fields: [costLedger.generationId],
    references: [generations.id],
  }),
}));

export const sequencesRelations = relations(sequences, ({ one }) => ({
  project: one(projects, { fields: [sequences.projectId], references: [projects.id] }),
}));
