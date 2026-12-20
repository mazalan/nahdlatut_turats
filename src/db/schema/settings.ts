import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import { users } from './auth';

export const aiFeatureEnum = pgEnum('ai_feature', ['translate', 'diacritize', 'ocr']);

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
