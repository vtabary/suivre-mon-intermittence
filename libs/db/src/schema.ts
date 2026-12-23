import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Tables are declared here by the feature that first needs them.
// After any change, run `pnpm --filter @smi/db generate` and commit the new migration.

const timestamp = (name: string) => integer(name, { mode: 'timestamp_ms' });

export const user = sqliteTable('user', {
  id: text('id').primaryKey(),
  /** Always lower case, so that the unique constraint ignores the case. */
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['admin', 'member'] }).notNull(),
  createdAt: timestamp('created_at').notNull(),
});

export const session = sqliteTable(
  'session',
  {
    /** Public handle, safe to display. It does not give access to the session. */
    id: text('id').primaryKey(),
    /** The token itself is only known by the browser. */
    tokenHash: text('token_hash').notNull().unique(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at').notNull(),
    lastSeenAt: timestamp('last_seen_at').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
  },
  (table) => [index('session_user_id_index').on(table.userId)],
);

/** Pending invitations only: a row is deleted once the link is used or revoked. */
export const invitation = sqliteTable('invitation', {
  id: text('id').primaryKey(),
  /** The token itself is only in the link. */
  tokenHash: text('token_hash').notNull().unique(),
  /** Reminds the administrator who the link is for. */
  label: text('label').notNull(),
  createdAt: timestamp('created_at').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
});
