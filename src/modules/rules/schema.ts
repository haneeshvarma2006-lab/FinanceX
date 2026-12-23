import { sql } from 'drizzle-orm';
import { check, index, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { boolean, json, timestamp } from '@/lib/db/columns';
import { newId } from '@/lib/db/id';
import { users } from '@/modules/identity/schema';

/**
 * User-defined automation.
 *
 * Rules are DATA, never code. The trigger and action are each a named type
 * plus a typed, Zod-validated config object — there is no expression to
 * evaluate, no template to interpolate, and nothing a user can put in a rule
 * that the engine will execute. That is a deliberate boundary: a rules engine
 * that evaluates user-supplied expressions is a remote code execution feature
 * wearing a friendly hat.
 */
export const automationRules = sqliteTable(
  'automation_rules',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    name: text({ length: 120 }).notNull(),
    enabled: boolean().notNull().default(true),

    /** See TRIGGERS in triggers.ts. */
    triggerType: text({ length: 48 }).notNull(),
    triggerConfig: json().$type<Record<string, unknown>>().notNull().default({}),

    /** See ACTIONS in actions.ts. */
    actionType: text({ length: 48 }).notNull(),
    actionConfig: json().$type<Record<string, unknown>>().notNull().default({}),

    lastFiredAt: timestamp(),
    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('automation_rules_user_enabled_idx').on(t.userId, t.enabled),
    uniqueIndex('automation_rules_user_name_key').on(t.userId, t.name),
  ],
);

/**
 * Every evaluation, not just every firing.
 *
 * A rule that quietly does nothing is indistinguishable from a broken one
 * unless the misses are recorded too. This is what lets the UI answer "why
 * didn't that fire?" — which is the question users actually ask.
 */
export const automationRuns = sqliteTable(
  'automation_runs',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    ruleId: text({ length: 36 })
      .notNull()
      .references(() => automationRules.id, { onDelete: 'cascade' }),

    /** fired | not_matched | suppressed | error */
    status: text({ length: 16 }).notNull(),
    /** Plain-language explanation, shown to the user verbatim. */
    reason: text().notNull(),

    /** The observed values the decision was made from, for auditability. */
    observed: json().$type<Record<string, unknown>>(),

    firedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('automation_runs_rule_fired_idx').on(t.ruleId, t.firedAt),
    index('automation_runs_user_fired_idx').on(t.userId, t.firedAt),
    check(
      'automation_runs_status_check',
      sql`${t.status} in ('fired','not_matched','suppressed','error')`,
    ),
  ],
);

export type AutomationRule = typeof automationRules.$inferSelect;
export type AutomationRun = typeof automationRuns.$inferSelect;
