import { describe, expect, it } from 'vitest';
import {
  confirmationMessage,
  emailChangedMessage,
  emailChangeMessage,
  invitationMessage,
  passwordChangedMessage,
  passwordResetMessage,
  testMessage,
} from './messages.ts';

const link = 'https://smi.example.org/page#token';

describe('messages', () => {
  it.each([
    invitationMessage(link, new Date('2027-01-09T10:00:00Z')),
    confirmationMessage(link),
    passwordResetMessage(link),
    passwordChangedMessage(link),
    emailChangeMessage(link),
    emailChangedMessage(link),
  ])('gives the link in both versions: $subject', ({ text, html }) => {
    expect(text.split('\n')).toContain(link);
    const targets = [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);
    expect(targets).toEqual([link, link]);
  });

  it('has no button when there is nothing to open', () => {
    expect(testMessage().html).not.toContain('href');
  });

  it('loads nothing from a server, which would tell when a message is read', () => {
    expect(confirmationMessage(link).html).not.toMatch(/<img|<link|url\(|src=/i);
  });

  it('keeps the punctuation next to its word', () => {
    expect(passwordChangedMessage(link).html).toContain('«&nbsp;Mot de passe oublié&nbsp;?&nbsp;»');
  });

  it('escapes what it inserts', () => {
    const { html, text } = confirmationMessage('https://smi.example.org/?a="><b>&c');
    expect(html).toContain('href="https://smi.example.org/?a=&quot;&gt;&lt;b&gt;&amp;c"');
    expect(html).not.toContain('<b>');
    expect(text).toContain('?a="><b>&c');
  });
});
