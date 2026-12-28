import { relations, sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { boolean, date, json, timestamp } from '@/lib/db/columns';
import { newId } from '@/lib/db/id';

export const users = sqliteTable(
  'users',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),

    /**
     * Stored lower-cased and compared case-insensitively via the unique index
     * below, so Alice@example.com and alice@example.com cannot both register.
     */
    email: text({ length: 320 }).notNull(),
    passwordHash: text().notNull(),

    displayName: text({ length: 120 }).notNull(),
    avatarUrl: text(),

    /** Null until proven. Unverified accounts cannot receive non-essential mail. */
    emailVerifiedAt: timestamp(),

    /**
     * Date of birth, collected for the age gate only.
     *
     * A self-declared date is NOT legal age verification in most jurisdictions
     * (see docs/AGE-POLICY.md); it is a good-faith gate, and the policy says so
     * rather than implying compliance it cannot deliver.
     */
    dateOfBirth: date(),
    /** Denormalised at sign-up so a gate check never needs date arithmetic. */
    ageVerifiedAt: timestamp(),

    onboardingCompletedAt: timestamp(),

    /**
     * Set when the user asks for deletion. The row is retained for the grace
     * period so an accidental or malicious deletion can be undone, then purged.
     */
    deletionRequestedAt: timestamp(),
    timezone: text({ length: 64 }).notNull().default('Asia/Kolkata'),
    locale: text({ length: 16 }).notNull().default('en-IN'),
    baseCurrency: text({ length: 3 }).notNull().default('INR'),
    /** The day of the month their money comes in, 1 to 31. */
    payday: integer(),
    /** Shown to friends on a split link, so that they can pay. */
    upiId: text({ length: 80 }),

    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
    deletedAt: timestamp(),
  },
  (t) => [uniqueIndex('users_email_lower_key').on(sql`lower(${t.email})`)],
);

/**
 * A linked external identity.
 *
 * Duplicate-account prevention: the unique index on (provider, subject) stops
 * the same Google account being attached twice, and linking is keyed on a
 * *verified* email so an unverified address cannot be used to claim someone
 * else's account.
 */
export const oauthAccounts = sqliteTable(
  'oauth_accounts',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    provider: text({ length: 32 }).notNull(),
    /** The provider's stable subject claim — never the email, which can change. */
    subject: text({ length: 255 }).notNull(),

    /** Email as the provider asserted it, for audit. Not used for lookup. */
    providerEmail: text({ length: 320 }),

    linkedAt: timestamp().notNull().defaultNow(),
    lastUsedAt: timestamp(),
  },
  (t) => [
    uniqueIndex('oauth_accounts_provider_subject_key').on(t.provider, t.subject),
    index('oauth_accounts_user_id_idx').on(t.userId),
  ],
);

/**
 * Short-lived OAuth handshake state.
 *
 * Holds the CSRF state, the PKCE verifier, and the OIDC nonce between the
 * redirect out and the callback back. Rows are single-use and expire in
 * minutes, so a replayed callback finds nothing to consume.
 */
export const oauthStates = sqliteTable(
  'oauth_states',
  {
    /** The state value itself, hashed — it travels through the user agent. */
    stateHash: text({ length: 64 }).primaryKey(),
    codeVerifier: text({ length: 128 }).notNull(),
    nonce: text({ length: 64 }).notNull(),

    /** Where to land afterwards. Validated as a same-origin path before use. */
    redirectTo: text({ length: 512 }),

    /** Set when the account being linked is already signed in. */
    linkToUserId: text({ length: 36 }).references(() => users.id, { onDelete: 'cascade' }),

    expiresAt: timestamp().notNull(),
    createdAt: timestamp().notNull().defaultNow(),
  },
  (t) => [index('oauth_states_expires_at_idx').on(t.expiresAt)],
);

/**
 * A verified external identity waiting for the user to finish signing up.
 *
 * A new person arriving via Google still has to pass the age gate and give
 * consent, so their verified identity is parked here between the OAuth
 * callback and the completion form. It lives in its own table, keyed by an
 * unguessable random id held in an httpOnly cookie — never in the query string,
 * where the email or subject could simply be edited.
 */
export const pendingRegistrations = sqliteTable(
  'pending_registrations',
  {
    /** Random; the raw value is the cookie, only its hash is stored. */
    tokenHash: text({ length: 64 }).primaryKey(),

    provider: text({ length: 32 }).notNull(),
    subject: text({ length: 255 }).notNull(),
    email: text({ length: 320 }).notNull(),
    displayName: text({ length: 120 }),
    avatarUrl: text(),

    redirectTo: text({ length: 512 }),
    expiresAt: timestamp().notNull(),
    createdAt: timestamp().notNull().defaultNow(),
  },
  (t) => [index('pending_registrations_expires_at_idx').on(t.expiresAt)],
);

/**
 * Explicit, versioned, revocable consent records.
 *
 * Versioned because consent to v1 of a privacy notice is not consent to v2;
 * without the version a later change silently inherits an old agreement.
 */
export const consents = sqliteTable(
  'consents',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    kind: text({ length: 48 }).notNull(),
    documentVersion: text({ length: 32 }).notNull(),

    grantedAt: timestamp().notNull().defaultNow(),
    revokedAt: timestamp(),

    ip: text({ length: 45 }),
    userAgent: text({ length: 512 }),
  },
  (t) => [index('consents_user_id_kind_idx').on(t.userId, t.kind)],
);

export const sessions = sqliteTable(
  'sessions',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    /**
     * Only the SHA-256 of the session token is stored. A database disclosure
     * therefore does not hand the attacker usable sessions.
     */
    tokenHash: text({ length: 64 }).notNull(),

    /** Hard ceiling on session age, regardless of activity. */
    expiresAt: timestamp().notNull(),
    /** Rolls forward on use; a session idle past this is dead. */
    idleExpiresAt: timestamp().notNull(),

    ip: text({ length: 45 }),
    userAgent: text({ length: 512 }),

    /**
     * Which client holds this session: 'web' | 'mobile' | 'api'.
     *
     * Recorded so Settings → Security can distinguish "iPhone" from "Chrome on
     * Mac" and revoke one without the other. A session is a session — mobile
     * is not privileged — but a user cannot make a sensible revocation
     * decision about rows that all look identical.
     */
    client: text({ length: 16 }).notNull().default('web'),

    createdAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('sessions_token_hash_key').on(t.tokenHash),
    index('sessions_user_id_idx').on(t.userId),
    index('sessions_expires_at_idx').on(t.expiresAt),
  ],
);

/**
 * Append-only. Nothing in the application updates or deletes a row here; that
 * is the point of an audit trail.
 */
export const auditLog = sqliteTable(
  'audit_log',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),

    /** Nullable: a failed sign-in for an unknown address has no user. */
    userId: text({ length: 36 }).references(() => users.id, { onDelete: 'set null' }),

    action: text({ length: 64 }).notNull(),
    entityType: text({ length: 64 }),
    entityId: text({ length: 36 }),

    metadata: json().$type<Record<string, unknown>>(),
    ip: text({ length: 45 }),
    userAgent: text({ length: 512 }),

    createdAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    index('audit_log_user_id_created_at_idx').on(t.userId, t.createdAt),
    index('audit_log_action_created_at_idx').on(t.action, t.createdAt),
  ],
);

/**
 * Fixed-window counters for sign-in and sign-up throttling.
 *
 * Deliberately in the database rather than in memory: an in-process counter resets
 * on every deploy and is useless across more than one instance, which makes it
 * a rate limiter in name only.
 */
export const rateLimits = sqliteTable(
  'rate_limits',
  {
    /** e.g. "signin:ip:203.0.113.4" or "signin:account:alice@example.com" */
    key: text({ length: 200 }).primaryKey(),
    count: integer().notNull().default(0),
    windowStartedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [index('rate_limits_window_started_at_idx').on(t.windowStartedAt)],
);

/**
 * Per-category email subscription state.
 *
 * Categories are separate rows rather than booleans on `users` so a new
 * category does not need a schema migration, and so an unsubscribe can target
 * exactly one category without touching the others.
 */
export const emailPreferences = sqliteTable(
  'email_preferences',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    /** See EMAIL_CATEGORIES in modules/email/categories.ts */
    category: text({ length: 32 }).notNull(),
    subscribed: boolean().notNull().default(true),

    updatedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [uniqueIndex('email_preferences_user_category_key').on(t.userId, t.category)],
);

/**
 * Address-level suppression, independent of any account.
 *
 * Keyed on the address rather than the user id on purpose: a hard bounce or a
 * spam complaint must keep suppressing that address even if the account is
 * deleted and someone later signs up with it again.
 */
export const emailSuppressions = sqliteTable(
  'email_suppressions',
  {
    email: text({ length: 320 }).primaryKey(),
    reason: text({ length: 32 }).notNull(),
    createdAt: timestamp().notNull().defaultNow(),
  },
  (t) => [index('email_suppressions_created_at_idx').on(t.createdAt)],
);

/**
 * Single-use, expiring tokens for verification and one-click unsubscribe.
 *
 * Only the hash is stored, and `usedAt` gives replay protection: a token that
 * has been redeemed once is refused on every later presentation.
 */
export const emailTokens = sqliteTable(
  'email_tokens',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    kind: text({ length: 32 }).notNull(),
    tokenHash: text({ length: 64 }).notNull(),

    /** For unsubscribe tokens: which category this token turns off. */
    category: text({ length: 32 }),

    expiresAt: timestamp().notNull(),
    usedAt: timestamp(),
    createdAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('email_tokens_token_hash_key').on(t.tokenHash),
    index('email_tokens_user_id_kind_idx').on(t.userId, t.kind),
  ],
);

/**
 * Delivery record. Subject and category only — never the rendered body, which
 * would put personal and financial content into a second store for no benefit.
 */
export const emailLog = sqliteTable(
  'email_log',
  {
    id: text({ length: 36 }).primaryKey().$defaultFn(newId),
    userId: text({ length: 36 }).references(() => users.id, { onDelete: 'set null' }),

    category: text({ length: 32 }).notNull(),
    subject: text({ length: 256 }).notNull(),
    status: text({ length: 24 }).notNull(),
    /** Why a send was skipped: unsubscribed, suppressed, unverified. */
    skipReason: text({ length: 32 }),

    createdAt: timestamp().notNull().defaultNow(),
  },
  (t) => [index('email_log_user_id_created_at_idx').on(t.userId, t.createdAt)],
);

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  oauthAccounts: many(oauthAccounts),
  emailPreferences: many(emailPreferences),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export type User = typeof users.$inferSelect;
export type OAuthAccount = typeof oauthAccounts.$inferSelect;
export type PendingRegistration = typeof pendingRegistrations.$inferSelect;
export type EmailPreference = typeof emailPreferences.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
