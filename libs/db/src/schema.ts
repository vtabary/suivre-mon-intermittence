import { sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

// Tables are declared here by the feature that first needs them, for SQLite, and in
// `schema-postgresql.ts` for PostgreSQL. A test compares the two files.
// After any change, run `pnpm --filter @smi/db generate` and commit both migrations.

const timestamp = (name: string) => integer(name, { mode: 'timestamp_ms' });

// The six tables below belong to Better Auth, which finds the columns by their property names.
// Several of them are required by the library without being used by the application.

export const user = sqliteTable(
  'user',
  {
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
    /** The password alone does not open the account. */
    twoFactorEnabled: integer('two_factor_enabled', { mode: 'boolean' }).notNull().default(false),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull(),
  },
  // Two people who open a new instance at the same time cannot both become its administrator.
  (table) => [
    uniqueIndex('user_administrator_unique')
      .on(table.role)
      .where(sql`role = 'admin'`),
  ],
);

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

/** Authenticator application of an account. Both secrets are encrypted with the key `auth-secret`. */
export const twoFactor = sqliteTable('two_factor', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: 'cascade' }),
  secret: text('secret').notNull(),
  /** Those that are left: a code disappears once used. */
  backupCodes: text('backup_codes').notNull(),
  /** False until a first code proves that the application works. */
  verified: integer('verified', { mode: 'boolean' }).notNull().default(false),
  failedVerificationCount: integer('failed_verification_count').notNull().default(0),
  lockedUntil: timestamp('locked_until'),
});

/** Keys with which a device signs in without a password. Only the public part is known here. */
export const passkey = sqliteTable(
  'passkey',
  {
    id: text('id').primaryKey(),
    /** Device from which the passkey was added. */
    name: text('name'),
    publicKey: text('public_key').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    credentialID: text('credential_id').notNull().unique(),
    counter: integer('counter').notNull(),
    deviceType: text('device_type').notNull(),
    backedUp: integer('backed_up', { mode: 'boolean' }).notNull(),
    transports: text('transports'),
    /** Model of the device or of the password manager. */
    aaguid: text('aaguid'),
    createdAt: timestamp('created_at').notNull(),
  },
  (table) => [index('passkey_user_id_index').on(table.userId)],
);

/** Pending invitations only: a row is deleted once the link is used or revoked. */
export const invitation = sqliteTable('invitation', {
  id: text('id').primaryKey(),
  /** The token itself is only in the link. */
  tokenHash: text('token_hash').notNull().unique(),
  /** Reminds the administrator who the link is for. */
  label: text('label').notNull(),
  /** Address that received the link. Signing up with it proves that it belongs to the guest. */
  email: text('email'),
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
  /** Protects the public forms from robots. */
  captcha: integer('captcha', { mode: 'boolean' }).notNull().default(false),
});

/**
 * What the administrator publishes on the legal notice page, in a single row that is missing until
 * the first change. An empty text has not been filled in.
 */
export const legalNotice = sqliteTable('legal_notice', {
  id: integer('id').primaryKey(),
  publisherName: text('publisher_name').notNull().default(''),
  publisherAddress: text('publisher_address').notNull().default(''),
  publisherEmail: text('publisher_email').notNull().default(''),
  publisherPhone: text('publisher_phone').notNull().default(''),
  publicationDirector: text('publication_director').notNull().default(''),
  hostName: text('host_name').notNull().default(''),
  hostAddress: text('host_address').notNull().default(''),
  hostPhone: text('host_phone').notNull().default(''),
  privacyContact: text('privacy_contact').notNull().default(''),
  additionalText: text('additional_text').notNull().default(''),
});

// The tables below hold the personal data of each account, and belong to it through `userId`.

/** What the calculations need to know about a person. The row is missing until the first change. */
export const profile = sqliteTable('profile', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  /** Civil date. */
  birthDate: text('birth_date'),
  alsaceMoselle: integer('alsace_moselle', { mode: 'boolean' }).notNull(),
  csgRate: text('csg_rate', { enum: ['standard', 'reduced', 'exempt'] }).notNull(),
});

/** Progress of the assistant of the first use. Without a row, it was never left nor continued. */
export const onboarding = sqliteTable('onboarding', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  /** First step that is still to be done. */
  step: text('step', { enum: ['situation', 'right', 'contracts', 'absences', 'done'] }).notNull(),
  situation: text('situation', { enum: ['current', 'general', 'first', 'ended'] }),
  trade: text('trade', { enum: ['10', '8', 'both'] }),
});

export const employer = sqliteTable(
  'employer',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** The 14 digits, without spaces. */
    siret: text('siret'),
  },
  // Two accounts can have the same employer. Employers without a SIRET are all distinct.
  (table) => [uniqueIndex('employer_user_siret_unique').on(table.userId, table.siret)],
);

/** Groups the work done for an employer. */
export const contract = sqliteTable(
  'contract',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    // Without a cascade: an employer that is used cannot be deleted.
    employerId: text('employer_id')
      .notNull()
      .references(() => employer.id),
    /** Empty when the contract has none. */
    label: text('label').notNull().default(''),
    annexe: text('annexe', { enum: ['8', '10', 'teaching', 'general'] }).notNull(),
    status: text('status', { enum: ['pending', 'signed'] }).notNull(),
    /** Civil dates, both included. */
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    /** Civil date of the payment, which covers the whole contract. Null while it is not paid. */
    paidOn: text('paid_on'),
    createdAt: timestamp('created_at').notNull(),
  },
  (table) => [
    index('contract_user_id_index').on(table.userId),
    index('contract_employer_id_index').on(table.employerId),
  ],
);

/** Work done under a contract: a cachet, or a number of hours. */
export const workEntry = sqliteTable(
  'work_entry',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    contractId: text('contract_id')
      .notNull()
      .references(() => contract.id, { onDelete: 'cascade' }),
    /** Civil date of the first day, when the hours cover several of them. */
    date: text('date').notNull(),
    basis: text('basis', { enum: ['day', 'hours'] }).notNull(),
    /** With up to two decimals: round the sums. Null for a cachet, credited with a flat 12 hours. */
    hours: real('hours'),
    rehearsal: integer('rehearsal', { mode: 'boolean' }).notNull(),
    /** Before the flat-rate deduction for professional expenses. Null while it is unknown. */
    grossCents: integer('gross_cents'),
  },
  (table) => [
    index('work_entry_user_id_index').on(table.userId),
    index('work_entry_contract_id_index').on(table.contractId),
  ],
);

/** Absences and trainings, which count without being work. */
export const creditedPeriod = sqliteTable(
  'credited_period',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    kind: text('kind', {
      enum: [
        'sickness',
        'contractSickness',
        'maternity',
        'adoption',
        'workAccident',
        'longTermIllness',
        'training',
      ],
    }).notNull(),
    /** Civil dates, both included. */
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    /** With up to two decimals. Null for an absence, whose hours come from its days. */
    hours: real('hours'),
  },
  (table) => [index('credited_period_user_id_index').on(table.userId)],
);

/** Rights opened in annexe 8 or 10, or in the general scheme, as notified by France Travail. */
export const entitlement = sqliteTable(
  'entitlement',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    annexe: text('annexe', { enum: ['8', '10', 'general'] }).notNull(),
    /** Civil date: end of the contract that opened the rights. */
    contractEndDate: text('contract_end_date').notNull(),
    /** Civil date: last day of the rights. */
    anniversaryDate: text('anniversary_date').notNull(),
    /** Before social contributions. Null while it is unknown. */
    dailyAllowanceCents: integer('daily_allowance_cents'),
    /** Days without allowance ("franchises"), as notified. Null while they are unknown. */
    paidLeaveWaitingDays: integer('paid_leave_waiting_days'),
    salaryWaitingDays: integer('salary_waiting_days'),
    /** Days of allowance left, in the general scheme only. */
    remainingDays: integer('remaining_days'),
    /** Civil date: day at the end of which they were left. */
    remainingOn: text('remaining_on'),
  },
  // The end of a contract only opens rights once.
  (table) => [
    uniqueIndex('entitlement_user_contract_end_unique').on(table.userId, table.contractEndDate),
  ],
);
