import { apiErrorSchema, emailChangesPerHour } from '@smi/schemas';
import type { z } from 'zod';

export const defaultTimeout = 10_000;
/** For the requests during which the server sends an e-mail: some mail servers are slow. */
export const emailTimeout = 40_000;

/** Refusal explained by the server. */
export class ApiError extends Error {
  /** Of the application or of Better Auth. */
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: object;
  signal?: AbortSignal;
  timeout?: number;
}

/** Calls the API, and throws an `ApiError` when the server explains why it refuses. */
export async function send(
  path: string,
  { method = 'GET', body, signal, timeout = defaultTimeout }: RequestOptions = {},
): Promise<Response> {
  const limit = AbortSignal.timeout(timeout);
  const response = await fetch(path, {
    method,
    signal: signal ? AbortSignal.any([signal, limit]) : limit,
    ...(body && {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  if (response.ok) return response;
  const error = apiErrorSchema.safeParse(await response.json().catch(() => undefined));
  if (error.success) throw new ApiError(error.data.code);
  throw new Error(`Unexpected answer from the server: ${String(response.status)}`);
}

/** Calls the API and validates its answer. */
export async function sendAndRead<Schema extends z.ZodType>(
  schema: Schema,
  path: string,
  options?: RequestOptions,
): Promise<z.output<Schema>> {
  const response = await send(path, options);
  return schema.parse(await response.json());
}

const invalidLink =
  'Ce lien n’est plus valable, ou concerne un autre compte. Demandez-en un nouveau.';
const captchaFailed = 'La vérification contre les robots a échoué. Réessayez.';
const invalidPassword = 'Le mot de passe doit avoir entre 12 et 200 caractères.';
const expiredSignIn = 'Cette connexion n’est plus valable. Recommencez avec votre mot de passe.';
const invalidCode =
  'Ce code est incorrect, périmé ou déjà utilisé. Vérifiez l’heure de votre appareil, ou attendez le code suivant.';
const oldSession =
  'Par sécurité, il faut s’être connecté depuis moins de 24 heures. Déconnectez-vous, puis reconnectez-vous.';
const oidcExpired =
  'La demande de connexion n’est plus valable. Recommencez, depuis l’adresse habituelle de l’application.';
// Browsers do not tell apart a refusal, a delay and a device without any passkey.
const passkeyCancelled =
  'La demande a été annulée, a expiré, ou cet appareil n’a pas de passkey utilisable.';
const passkeyFailed = 'La passkey n’a pas pu être vérifiée. Réessayez.';

/** By code of the application, of Better Auth, or of its exchange with the identity provider. */
const messages = new Map<string, string>(
  Object.entries({
    INVALID_REQUEST: 'Certaines informations sont incorrectes. Vérifiez votre saisie.',
    VALIDATION_ERROR: 'Certaines informations sont incorrectes. Vérifiez votre saisie.',
    INVALID_EMAIL: 'L’adresse e-mail n’est pas valide.',
    UNAUTHORIZED: 'Votre session est terminée. Reconnectez-vous.',
    FORBIDDEN: 'Cette action est réservée à l’administrateur.',
    NOT_FOUND: 'Cet élément n’existe plus. Rechargez la page.',
    CROSS_ORIGIN:
      'Le serveur ne reconnaît pas l’adresse de cette page. Vérifiez la configuration du proxy.',
    CAPTCHA_REQUIRED: captchaFailed,
    // Of Better Auth, when Cloudflare refuses a visitor.
    VERIFICATION_FAILED: captchaFailed,
    CAPTCHA_UNAVAILABLE:
      'La vérification contre les robots n’a pas pu se faire. Vérifiez que votre navigateur ne bloque pas challenges.cloudflare.com, puis réessayez.',
    TOO_MANY_ATTEMPTS: 'Trop de tentatives. Réessayez dans une minute.',
    ACCOUNT_TEMPORARILY_LOCKED: 'Trop de codes incorrects. Réessayez dans 15 minutes.',
    SESSION_NOT_FRESH: oldSession,
    // Named this way by the library when an account without a password is deleted.
    SESSION_EXPIRED: oldSession,

    INVALID_EMAIL_OR_PASSWORD: 'Adresse e-mail ou mot de passe incorrect.',
    INVALID_PASSWORD: 'Le mot de passe actuel est incorrect.',
    PASSWORD_TOO_SHORT: invalidPassword,
    PASSWORD_TOO_LONG: invalidPassword,
    BANNED_USER: 'Ce compte est désactivé. Contactez l’administrateur.',
    ADMINISTRATOR_ACCOUNT: 'Cette action est impossible sur un compte administrateur.',
    USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Un compte utilise déjà cette adresse e-mail.',
    REGISTRATION_CLOSED:
      'Les inscriptions sont fermées. Demandez un lien d’invitation à l’administrateur.',
    INVALID_INVITATION: 'Ce lien d’invitation n’est plus valable. Demandez-en un nouveau.',
    INVALID_TOKEN: invalidLink,
    TOKEN_EXPIRED: invalidLink,
    EMAIL_UNAVAILABLE: 'L’envoi d’e-mails n’est pas configuré sur ce serveur.',
    EMAIL_NOT_SENT:
      'Le message n’a pas pu être envoyé. Les journaux du serveur en indiquent la raison.',

    EMAIL_NOT_CONFIRMED:
      'Confirmez d’abord votre adresse e-mail. Rechargez la page pour continuer.',
    EMAIL_UNCHANGED: 'C’est déjà l’adresse de votre compte.',
    TOO_MANY_EMAIL_CHANGES: `Vous avez déjà fait ${String(emailChangesPerHour)} demandes. Réessayez dans une heure.`,

    ENTITLEMENT_ALREADY_EXISTS: 'Vous avez déjà saisi un droit pour cette fin de contrat.',
    SIRET_ALREADY_USED: 'Un autre de vos employeurs a déjà ce numéro SIRET.',
    EMPLOYER_IN_USE:
      'Au moins un contrat utilise cet employeur. Supprimez d’abord ses contrats, ou changez leur employeur.',

    INVALID_CODE: invalidCode,
    INVALID_BACKUP_CODE: invalidCode,
    INVALID_TWO_FACTOR_COOKIE: expiredSignIn,
    TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: expiredSignIn,
    TOTP_ALREADY_ENABLED: 'La double authentification est déjà activée sur ce compte.',

    PASSKEY_NOT_FOUND:
      'Cette passkey ne correspond à aucun compte. Connectez-vous autrement, puis supprimez-la de votre appareil.',
    CHALLENGE_NOT_FOUND: passkeyFailed,
    AUTHENTICATION_FAILED: passkeyFailed,
    FAILED_TO_VERIFY_REGISTRATION: passkeyFailed,
    AUTH_CANCELLED: passkeyCancelled,
    ERROR_CEREMONY_ABORTED: passkeyCancelled,
    ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY: passkeyCancelled,
    ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED: 'Cet appareil a déjà une passkey pour votre compte.',

    PROVIDER_NOT_FOUND: 'Le fournisseur d’identité ne répond pas. Réessayez dans un instant.',
    FAILED_TO_UNLINK_LAST_ACCOUNT:
      'Ce compte n’a pas de mot de passe. Demandez d’abord un lien de réinitialisation à l’administrateur pour en choisir un.',
    access_denied: 'La connexion a été annulée.',
    state_mismatch: oidcExpired,
    state_not_found: oidcExpired,
    email_not_found: 'Le fournisseur d’identité n’a pas transmis d’adresse e-mail valide.',
    account_not_linked:
      'Un compte utilise déjà cette adresse e-mail. Connectez-vous avec son mot de passe, puis liez-le depuis les réglages.',
    account_already_linked_to_different_user: 'Cette identité est déjà liée à un autre compte.',
  }),
);

/** Explains a failure to the user. */
export function describeError(
  error: unknown,
  fallback = 'Le serveur n’a pas pu répondre. Réessayez dans un instant.',
): string {
  if (!(error instanceof ApiError)) return fallback;
  // The other failures reported by the browser itself.
  if (error.code.startsWith('ERROR_') && !messages.has(error.code)) {
    return 'Cet appareil ne peut pas utiliser de passkey avec cette application.';
  }
  return messages.get(error.code) ?? fallback;
}
