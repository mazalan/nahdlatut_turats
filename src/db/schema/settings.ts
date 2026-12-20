import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import { users } from './auth';

export const aiFeatureEnum = pgEnum('ai_feature', ['translate', 'diacritize', 'ocr']);
export const storageDriverEnum = pgEnum('storage_driver', ['local', 'r2']);

export const aiProviderConfigs = pgTable('ai_provider_configs', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  baseUrl: text('base_url').notNull(),
  modelName: text('model_name').notNull(),
  visionModelName: text('vision_model_name'),
  apiKeyEncrypted: text('api_key_encrypted').notNull(),
  apiKeyIv: text('api_key_iv').notNull(),
  apiKeyAuthTag: text('api_key_auth_tag').notNull(),
  apiKeyMasked: text('api_key_masked').notNull(),
  maxTokensPerReq: integer('max_tokens_per_req').notNull().default(2000),
  dailyQuotaPerUser: integer('daily_quota_per_user').notNull().default(25),
  isActive: boolean('is_active').notNull().default(true),
  updatedBy: text('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const aiUsageLogs = pgTable(
  'ai_usage_logs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    feature: aiFeatureEnum('feature').notNull(),
    bookId: text('book_id'),
    pageId: text('page_id'),
    modelUsed: text('model_used').notNull(),
    promptTokens: integer('prompt_tokens').notNull().default(0),
    completionTokens: integer('completion_tokens').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('ai_usage_user_created_idx').on(t.userId, t.createdAt)],
);

export const siteSettings = pgTable('site_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull().default({}),
  description: text('description').notNull().default(''),
  updatedBy: text('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const storageConfigs = pgTable('storage_configs', {
  id: text('id').primaryKey(),
  activeDriver: storageDriverEnum('active_driver').notNull().default('local'),
  r2AccountId: text('r2_account_id'),
  r2BucketName: text('r2_bucket_name'),
  r2PublicBaseUrl: text('r2_public_base_url'),
  r2AccessKeyId: text('r2_access_key_id'),
  r2SecretEncrypted: text('r2_secret_encrypted'),
  r2SecretIv: text('r2_secret_iv'),
  r2SecretAuthTag: text('r2_secret_auth_tag'),
  r2SecretMasked: text('r2_secret_masked'),
  webpQuality: integer('webp_quality').notNull().default(84),
  maxUploadMb: integer('max_upload_mb').notNull().default(15),
  autoFallbackLocal: boolean('auto_fallback_local').notNull().default(true),
  updatedBy: text('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
