import { expect, it } from 'vitest';
import { captchaAttempt, captchaProof, solvesCaptcha } from './captcha.ts';

it('counts the zero bits at the start of a hash', () => {
  expect(solvesCaptcha(Uint8Array.of(0, 0b0001_0000, 255, 255), 11)).toBe(true);
  expect(solvesCaptcha(Uint8Array.of(0, 0b0001_0000, 0, 0), 12)).toBe(false);
  expect(solvesCaptcha(Uint8Array.of(255, 0, 0, 0), 1)).toBe(false);
  expect(solvesCaptcha(Uint8Array.of(0, 0, 0, 0), 32)).toBe(true);
});

it('writes the attempts and the proof as the server reads them', () => {
  expect(captchaAttempt('challenge', 2, 41)).toBe('challenge.2.41');
  expect(captchaProof('challenge', [3, 41])).toBe('challenge:3,41');
});
