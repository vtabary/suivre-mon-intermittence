import { apiErrorSchema, type ErrorCode } from '@smi/schemas';
import type { z } from 'zod';

const defaultTimeout = 10_000;
/** For the requests during which the server sends an e-mail: some mail servers are slow. */
export const emailTimeout = 40_000;

/** Refusal explained by the server. */
export class ApiError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode) {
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

const messages: Partial<Record<ErrorCode, string>> = {
  invalid_request: 'Certaines informations sont incorrectes. Vérifiez votre saisie.',
  unauthenticated: 'Votre session est terminée. Reconnectez-vous.',
  forbidden: 'Cette action est réservée à l’administrateur.',
  cross_origin:
    'Le serveur ne reconnaît pas l’adresse de cette page. Vérifiez la configuration du proxy.',
  setup_already_done: 'L’administrateur existe déjà. Rechargez la page pour vous connecter.',
  invalid_credentials: 'Adresse e-mail ou mot de passe incorrect.',
  wrong_password: 'Le mot de passe actuel est incorrect.',
  account_disabled: 'Ce compte est désactivé. Contactez l’administrateur.',
  administrator_account: 'Cette action est impossible sur un compte administrateur.',
  invalid_invitation: 'Ce lien d’invitation n’est plus valable. Demandez-en un nouveau.',
  invalid_password_reset: 'Ce lien de réinitialisation n’est plus valable. Demandez-en un nouveau.',
  registration_closed:
    'Les inscriptions sont fermées. Demandez un lien d’invitation à l’administrateur.',
  email_taken: 'Un compte utilise déjà cette adresse e-mail.',
  too_many_attempts: 'Trop de tentatives. Réessayez dans 15 minutes.',
  email_unavailable: 'L’envoi d’e-mails n’est pas configuré sur ce serveur.',
  email_not_sent:
    'Le message n’a pas pu être envoyé. Les journaux du serveur en indiquent la raison.',
  invalid_email_confirmation:
    'Ce lien n’est plus valable, ou concerne un autre compte. Demandez-en un nouveau depuis les réglages.',
  password_required:
    'Ce compte n’a pas de mot de passe. Demandez d’abord un lien de réinitialisation à l’administrateur pour en choisir un.',
  oidc_unavailable: 'Le fournisseur d’identité ne répond pas. Réessayez dans un instant.',
  oidc_cancelled: 'La connexion a été annulée.',
  oidc_expired:
    'La demande de connexion n’est plus valable. Recommencez, depuis l’adresse habituelle de l’application.',
  oidc_email_missing: 'Le fournisseur d’identité n’a pas transmis d’adresse e-mail valide.',
  oidc_account_not_linked:
    'Un compte utilise déjà cette adresse e-mail. Connectez-vous avec son mot de passe, puis liez-le depuis les réglages.',
  oidc_already_linked: 'Cette identité est déjà liée à un autre compte.',
  oidc_failed:
    'La connexion avec le fournisseur d’identité a échoué. Si cela se reproduit, prévenez l’administrateur.',
  invalid_code:
    'Ce code est incorrect, périmé ou déjà utilisé. Vérifiez l’heure de votre appareil, ou attendez le code suivant.',
  two_factor_expired: 'Cette connexion n’est plus valable. Recommencez avec votre mot de passe.',
  two_factor_already_enabled: 'La double authentification est déjà activée sur ce compte.',
  two_factor_disabled: 'La double authentification n’est pas activée sur ce compte.',
  passkey_unknown:
    'Cette passkey ne correspond à aucun compte. Connectez-vous autrement, puis supprimez-la de votre appareil.',
  passkey_failed: 'La passkey n’a pas pu être vérifiée. Réessayez.',
};

/** Explains a failure to the user. */
export function describeError(error: unknown): string {
  const known = error instanceof ApiError ? messages[error.code] : undefined;
  return known ?? 'Le serveur n’a pas pu répondre. Réessayez dans un instant.';
}
