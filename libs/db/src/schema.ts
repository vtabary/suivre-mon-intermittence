import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

// Tables are declared here by the feature that first needs them.
// After any change, run `pnpm --filter @smi/db generate` and commit the new migration.

const timestamp = (name: string) => integer(name, { mode: 'timestamp_ms' });

// The four tables below belong to Better Auth, which finds the columns by their property names.
// Several of them are required by the library without being used by the application.

export const user = sqliteTable('user', {
  id: text('id').primaryKey(),
  /** Always lower case, so that the unique constraint ignores the case. */
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  /** Not asked for: always empty. */
  name: text('name').notNull().default(''),
  image: text('image'),
  role: text('role', { enum: ['admin', 'member'] }).notNull(),
  /** A disabled account keeps its data, but nobody can sign in to it. */
  banned: integer('banned', { mode: 'boolean' }).notNull().default(false),
  banReason: text('ban_reason'),
  banExpires: timestamp('ban_expires'),
  createdAt: timestamp('created_at').notNull(),
  updatedAt: timestamp('updated_at').notNull(),
});

export const session = sqliteTable(
  'session',
  {
    /** Public handle, safe to display. It does not give access to the session. */
    id: text('id').primaryKey(),
    /** Useless without the signature of the cookie, whose key is outside the database. */
    token: text('token').notNull().unique(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    userAgent: text('user_agent'),
    /** Never recorded. */
    ipAddress: text('ip_address'),
    impersonatedBy: text('impersonated_by'),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
  },
  (table) => [index('session_user_id_index').on(table.userId)],
);

/**
 * Ways to sign in to an account. The password is the one of the provider `credential`. The other
 * providers are named after the address of their issuer. Their tokens are never recorded.
 */
export const account = sqliteTable(
  'account',
  {
    id: text('id').primaryKey(),
    providerId: text('provider_id').notNull(),
    /** Identifier given by the provider, or the one of the user for a password. */
    accountId: text('account_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** Argon2id hash. */
    password: text('password'),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at'),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
    scope: text('scope'),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('account_provider_account_unique').on(table.providerId, table.accountId),
    index('account_user_id_index').on(table.userId),
  ],
);

/** Pending single-use links, such as those that reset a password. */
export const verification = sqliteTable(
  'verification',
  {
    id: text('id').primaryKey(),
    /** Hashed: the token itself is only in the link. */
    identifier: text('identifier').notNull(),
    /** Identifier of the user, for a password reset. */
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull(),
  },
  (table) => [index('verification_identifier_index').on(table.identifier)],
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

/** Choices of the administrator, in a single row that is missing until the first change. */
export const instanceSetting = sqliteTable('instance_setting', {
  id: integer('id').primaryKey(),
  /** Lets anyone create a local account without an invitation. */
  openRegistration: integer('open_registration', { mode: 'boolean' }).notNull().default(false),
  /** Creates an account on the first sign-in of anyone whom the OpenID Connect provider knows. */
  openOidcRegistration: integer('open_oidc_registration', { mode: 'boolean' })
    .notNull()
    .default(false),
  /** Only hides the form, which stays available if the provider is down. */
  hidePasswordSignIn: integer('hide_password_sign_in', { mode: 'boolean' })
    .notNull()
    .default(false),
});
