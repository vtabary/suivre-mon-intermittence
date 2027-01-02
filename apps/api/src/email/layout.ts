import type { Message } from './mailer.ts';

export interface Content {
  subject: string;
  /** Paragraphs above the button. */
  before: string[];
  /** The only thing to open. A message without one only informs. */
  action?: { label: string; url: string };
  /** Paragraphs under the button, less visible. */
  after?: string[];
}

const appName = 'Suivre mon intermittence';
const greeting = 'Bonjour,';

const entities: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
const escape = (text: string) => text.replace(/[&<>"']/g, (character) => entities[character] ?? '');

/** Keeps the French punctuation on the same line as the word that it follows. */
const typeset = (text: string) =>
  escape(text)
    .replace(/ (?=[:;?!»])/g, '&nbsp;')
    .replaceAll('« ', '«&nbsp;');

const font = "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/**
 * Colors of the dark theme, for the programs that follow the device. The others keep the light
 * ones, which are written on each element because some programs ignore the style sheets.
 */
const darkStyles = `
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media (prefers-color-scheme: dark) {
    .page { background-color: #08161b !important; }
    .card { background-color: #0f2128 !important; border-color: #243940 !important; }
    .header { background-color: #092f39 !important; }
    .text { color: #ecf3f5 !important; }
    .soft { color: #9aafb5 !important; }
    .rule { border-color: #243940 !important; }
    .button { background-color: #f9b73f !important; }
    .button a { color: #291906 !important; }
    .link { color: #66c0d2 !important; }
  }`;

const paragraph = (text: string) =>
  `<p class="text" style="margin:0 0 16px;${font};font-size:16px;line-height:1.55;color:#091d25">${typeset(text)}</p>`;

const note = (text: string) =>
  `<p class="soft" style="margin:0 0 12px;${font};font-size:14px;line-height:1.5;color:#4e656c">${typeset(text)}</p>`;

/** The address stays readable under the button: it shows where the link goes, and can be copied. */
const button = ({ label, url }: NonNullable<Content['action']>) => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0">
  <tr>
    <td class="button" bgcolor="#005161" style="border-radius:10px;background-color:#005161">
      <a href="${escape(url)}" style="display:inline-block;padding:14px 24px;${font};font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none">${escape(label)}</a>
    </td>
  </tr>
</table>
<p class="soft" style="margin:0 0 24px;${font};font-size:13px;line-height:1.5;color:#4e656c">
  Si le bouton ne fonctionne pas, copiez cette adresse dans votre navigateur&nbsp;:<br>
  <a class="link" href="${escape(url)}" style="color:#005161;word-break:break-all">${escape(url)}</a>
</p>`;

/** Without any image: most programs hide them, and the instance can be out of their reach. */
function writeHtml({ subject, before, action, after = [] }: Content): string {
  const notes =
    after.length > 0
      ? `<div class="rule" style="border-top:1px solid #d6e0e3;padding-top:20px">${after.map(note).join('\n')}</div>`
      : '';
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escape(subject)}</title>
<style>${darkStyles}
</style>
</head>
<body class="page" style="margin:0;padding:0;background-color:#eaf2f3">
<div style="display:none;max-height:0;overflow:hidden">${escape(before[0] ?? '')}</div>
<table role="presentation" class="page" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#eaf2f3" style="background-color:#eaf2f3">
  <tr>
    <td align="center" style="padding:32px 12px">
      <table role="presentation" class="card" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:560px;background-color:#ffffff;border:1px solid #d6e0e3;border-radius:14px;border-collapse:separate;overflow:hidden;text-align:left">
        <tr>
          <td class="header" bgcolor="#005161" style="padding:20px 28px;background-color:#005161;${font};font-size:18px;line-height:1.2;color:#ffffff">
            <span style="color:#f7ad30">&#9679;</span>&nbsp; suivre mon <strong>intermittence</strong>
          </td>
        </tr>
        <tr>
          <td style="padding:32px 28px 20px">
            <h1 class="text" style="margin:0 0 20px;${font};font-size:24px;line-height:1.25;color:#091d25">${escape(subject)}</h1>
            ${[greeting, ...before].map(paragraph).join('\n')}
            ${action ? button(action) : ''}
            ${notes}
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>
`;
}

/** Writes a message twice: styled, and in plain text for the programs that prefer it. */
export function write(content: Content): Message {
  const { subject, before, action, after = [] } = content;
  const paragraphs = [greeting, ...before, ...(action ? [action.url] : []), ...after, appName];
  return { subject, text: `${paragraphs.join('\n\n')}\n`, html: writeHtml(content) };
}
