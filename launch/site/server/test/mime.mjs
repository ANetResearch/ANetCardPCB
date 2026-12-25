// Reads a received mail for the tests: headers, and the parts of a multipart mail with their content decoded.
import { decodeQuotedPrintable } from '../mail.mjs';

function split(raw) {
  const at = raw.indexOf('\r\n\r\n');
  const headers = {};
  for (const line of raw.slice(0, at).replace(/\r\n[ \t]+/g, ' ').split('\r\n')) {
    const i = line.indexOf(':');
    headers[line.slice(0, i).toLowerCase()] = line.slice(i + 1).trim();
  }
  return { headers, body: raw.slice(at + 4) };
}

/** { headers, type, parts } for a multipart, { headers, type, text } or { headers, type, bytes } for a single part. */
export function parseMail(raw) {
  const { headers, body } = split(raw);
  const [type] = (headers['content-type'] || 'text/plain').split(';');
  const boundary = /boundary="([^"]+)"/.exec(headers['content-type'] || '')?.[1];
  if (type.startsWith('multipart/')) {
    const pieces = `\r\n${body}`.split(`\r\n--${boundary}`);
    if (!pieces.at(-1).startsWith('--')) throw new Error('the last boundary is missing');
    return { headers, type, boundary, parts: pieces.slice(1, -1).map((p) => parseMail(p.replace(/^\r\n/, ''))) };
  }
  const coding = headers['content-transfer-encoding'];
  if (coding === 'quoted-printable') return { headers, type, text: decodeQuotedPrintable(body).replace(/\r\n/g, '\n') };
  if (coding === 'base64') return { headers, type, bytes: Buffer.from(body, 'base64') };
  return { headers, type, text: body };
}

/** The text, the HTML and the pictures of a mail, wherever they stand in it. */
export function readMail(raw) {
  const root = parseMail(raw);
  const flat = (p) => (p.parts ? p.parts.flatMap(flat) : [p]);
  const all = flat(root);
  return { root, headers: root.headers, text: all.find((p) => p.type === 'text/plain')?.text, html: all.find((p) => p.type === 'text/html')?.text,
    pictures: all.filter((p) => p.type.startsWith('image/')) };
}
