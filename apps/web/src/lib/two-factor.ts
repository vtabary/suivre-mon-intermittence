import {
  backupCodesSchema,
  sessionStateSchema,
  twoFactorSetupSchema,
  type PasswordConfirmation,
  type TwoFactorActivation,
  type TwoFactorCode,
} from '@smi/schemas';
import { send, sendAndRead } from '@/lib/api';

export const enterTwoFactorCode = (body: TwoFactorCode) =>
  sendAndRead(sessionStateSchema, '/api/session/two-factor', { method: 'POST', body });

export const prepareTwoFactor = (body: PasswordConfirmation) =>
  sendAndRead(twoFactorSetupSchema, '/api/account/two-factor', { method: 'POST', body });

export const activateTwoFactor = (body: TwoFactorActivation) =>
  send('/api/account/two-factor', { method: 'PUT', body });

export const disableTwoFactor = (body: PasswordConfirmation) =>
  send('/api/account/two-factor/disable', { method: 'POST', body });

export const renewBackupCodes = (body: PasswordConfirmation) =>
  sendAndRead(backupCodesSchema, '/api/account/two-factor/backup-codes', { method: 'POST', body });
