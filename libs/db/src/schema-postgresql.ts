import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  timestamp as pgTimestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// Same tables as in `schema.ts`, which explains them, with the types of PostgreSQL. A test compares
// the two files. After any change, run `pnpm --filter @smi/db generate` and commit both migrations.

/** As precise as the dates of JavaScript, so that a date that is read back is still the same. */
const timestamp = (name: string) =>
  pgTimestamp(name, { mode: 'date', precision: 3, withTimezone: true });

/** Better Auth leaves it to PostgreSQL to identify the rows of its tables. */
const generatedId = () =>
  text('id')
    .primaryKey()
    .default(sql`gen_random_uuid()::text`);

export const user = pgTable(
  'user',
  {
    id: generatedId(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified').notNull().default(false),
    name: text('name').notNull().default(''),
    image: text('image'),
    role: text('role', { enum: ['admin', 'member'] }).notNull(),
    banned: boolean('banned').notNull().default(false),
    banReason: text('ban_reason'),
    banExpires: timestamp('ban_expires'),
    twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('user_administrator_unique')
      .on(table.role)
      .where(sql`role = 'admin'`),
  ],
);

export const session = pgTable(
  'session',
  {
    id: generatedId(),
    token: text('token').notNull().unique(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    userAgent: text('user_agent'),
    ipAddress: text('ip_address'),
    impersonatedBy: text('impersonated_by'),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
  },
  (table) => [index('session_user_id_index').on(table.userId)],
);

export const account = pgTable(
  'account',
  {
    id: generatedId(),
    providerId: text('provider_id').notNull(),
    accountId: text('account_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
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

export const verification = pgTable(
  'verification',
  {
    id: generatedId(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull(),
  },
  (table) => [index('verification_identifier_index').on(table.identifier)],
);

export const twoFactor = pgTable('two_factor', {
  id: generatedId(),
  userId: text('user_id')
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: 'cascade' }),
  secret: text('secret').notNull(),
  backupCodes: text('backup_codes').notNull(),
  verified: boolean('verified').notNull().default(false),
  failedVerificationCount: integer('failed_verification_count').notNull().default(0),
  lockedUntil: timestamp('locked_until'),
});

export const passkey = pgTable(
  'passkey',
  {
    id: generatedId(),
    name: text('name'),
    publicKey: text('public_key').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    credentialID: text('credential_id').notNull().unique(),
    // Goes up to 2^32, which is too much for an integer of PostgreSQL.
    counter: bigint('counter', { mode: 'number' }).notNull(),
    deviceType: text('device_type').notNull(),
    backedUp: boolean('backed_up').notNull(),
    transports: text('transports'),
    aaguid: text('aaguid'),
    createdAt: timestamp('created_at').notNull(),
  },
  (table) => [index('passkey_user_id_index').on(table.userId)],
);

export const invitation = pgTable('invitation', {
  id: text('id').primaryKey(),
  tokenHash: text('token_hash').notNull().unique(),
  label: text('label').notNull(),
  email: text('email'),
  createdAt: timestamp('created_at').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
});

export const instanceSetting = pgTable('instance_setting', {
  id: integer('id').primaryKey(),
  openRegistration: boolean('open_registration').notNull().default(false),
  openOidcRegistration: boolean('open_oidc_registration').notNull().default(false),
  captcha: boolean('captcha').notNull().default(false),
});

export const legalNotice = pgTable('legal_notice', {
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

export const profile = pgTable('profile', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  birthDate: text('birth_date'),
  alsaceMoselle: boolean('alsace_moselle').notNull(),
  csgRate: text('csg_rate', { enum: ['standard', 'reduced', 'exempt'] }).notNull(),
});

export const onboarding = pgTable('onboarding', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  step: text('step', { enum: ['situation', 'right', 'contracts', 'absences', 'done'] }).notNull(),
  situation: text('situation', { enum: ['current', 'general', 'first', 'ended'] }),
  trade: text('trade', { enum: ['10', '8', 'both'] }),
});

export const employer = pgTable(
  'employer',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    siret: text('siret'),
  },
  (table) => [uniqueIndex('employer_user_siret_unique').on(table.userId, table.siret)],
);

export const contract = pgTable(
  'contract',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    employerId: text('employer_id')
      .notNull()
      .references(() => employer.id),
    label: text('label').notNull().default(''),
    annexe: text('annexe', { enum: ['8', '10', 'teaching', 'general'] }).notNull(),
    status: text('status', { enum: ['pending', 'signed'] }).notNull(),
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    paidOn: text('paid_on'),
    createdAt: timestamp('created_at').notNull(),
  },
  (table) => [
    index('contract_user_id_index').on(table.userId),
    index('contract_employer_id_index').on(table.employerId),
  ],
);

export const workEntry = pgTable(
  'work_entry',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    contractId: text('contract_id')
      .notNull()
      .references(() => contract.id, { onDelete: 'cascade' }),
    date: text('date').notNull(),
    basis: text('basis', { enum: ['day', 'hours'] }).notNull(),
    hours: doublePrecision('hours'),
    rehearsal: boolean('rehearsal').notNull(),
    grossCents: integer('gross_cents'),
  },
  (table) => [
    index('work_entry_user_id_index').on(table.userId),
    index('work_entry_contract_id_index').on(table.contractId),
  ],
);

export const creditedPeriod = pgTable(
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
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    hours: doublePrecision('hours'),
  },
  (table) => [index('credited_period_user_id_index').on(table.userId)],
);

export const entitlement = pgTable(
  'entitlement',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    annexe: text('annexe', { enum: ['8', '10', 'general'] }).notNull(),
    contractEndDate: text('contract_end_date').notNull(),
    anniversaryDate: text('anniversary_date').notNull(),
    dailyAllowanceCents: integer('daily_allowance_cents'),
    paidLeaveWaitingDays: integer('paid_leave_waiting_days'),
    salaryWaitingDays: integer('salary_waiting_days'),
    remainingDays: integer('remaining_days'),
    remainingOn: text('remaining_on'),
  },
  (table) => [
    uniqueIndex('entitlement_user_contract_end_unique').on(table.userId, table.contractEndDate),
  ],
);
