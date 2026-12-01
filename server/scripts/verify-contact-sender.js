/**
 * Checks that Gmail sends Book A Call / mentorship mail as CONTACT_SENDER_EMAIL instead of rewriting From.
 *
 * Sends one message to the authenticated SMTP mailbox itself (never to customers or contact@), then reads
 * the From header Gmail actually stored in that mailbox's Sent folder over IMAP. No secrets are printed.
 *
 *   NODE_ENV=production node scripts/verify-contact-sender.js [--attachment-mb=10]
 *
 * Exit codes: 0 sender kept, 2 Gmail rewrote From, 1 error.
 */
import crypto from 'crypto';
import tls from 'tls';
import { config } from '../src/config.js';
import { contactFrom, getContactTransporter } from '../src/mail.js';

const attachmentMb = Number((process.argv.find((a) => a.startsWith('--attachment-mb=')) || '').split('=')[1] || 0);
const login = config.smtp.contactUser && config.smtp.contactPass
  ? { user: config.smtp.contactUser, pass: config.smtp.contactPass }
  : { user: config.smtp.user, pass: config.smtp.pass };

function imapSession(host = 'imap.gmail.com') {
  const socket = tls.connect({ host, port: 993, servername: host });
  let buffer = '';
  let waiter = null;
  socket.setEncoding('utf8');
  socket.on('data', (chunk) => {
    buffer += chunk;
    if (waiter && waiter.test(buffer)) {
      const { resolve } = waiter;
      waiter = null;
      const out = buffer;
      buffer = '';
      resolve(out);
    }
  });
  const until = (test) =>
    new Promise((resolve, reject) => {
      waiter = { test, resolve };
      socket.once('error', reject);
      if (test(buffer)) socket.emit('data', '');
    });
  let n = 0;
  return {
    ready: until((b) => /^\* OK/m.test(b)),
    async cmd(command) {
      const tag = `A${++n}`;
      socket.write(`${tag} ${command}\r\n`);
      const out = await until((b) => new RegExp(`^${tag} (OK|NO|BAD)`, 'm').test(b));
      if (!new RegExp(`^${tag} OK`, 'm').test(out)) throw new Error(`IMAP ${command.split(' ')[0]} failed`);
      return out;
    },
    close: () => socket.end(),
  };
}

const quote = (value) => `"${String(value).replace(/["\\]/g, '\\$&')}"`;

async function readSentFrom(token) {
  const imap = imapSession();
  await imap.ready;
  try {
    await imap.cmd(`LOGIN ${quote(login.user)} ${quote(login.pass)}`);
    const list = await imap.cmd('LIST "" "*"');
    const sent = list.split('\n').find((l) => /\\Sent/.test(l))?.match(/"([^"]+)"\s*$/)?.[1];
    if (!sent) throw new Error('No Sent folder found over IMAP');
    await imap.cmd(`EXAMINE ${quote(sent)}`);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const search = await imap.cmd(`UID SEARCH SUBJECT ${quote(token)}`);
      const uid = search.match(/^\* SEARCH ([\d ]+)/m)?.[1]?.trim().split(' ').pop();
      if (uid) {
        const fetched = await imap.cmd(`UID FETCH ${uid} (BODY.PEEK[HEADER.FIELDS (FROM SENDER REPLY-TO TO SUBJECT)] RFC822.SIZE)`);
        return fetched;
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    throw new Error('Sent message not found in the Sent folder');
  } finally {
    await imap.cmd('LOGOUT').catch(() => {});
    imap.close();
  }
}

async function main() {
  const transport = getContactTransporter();
  if (!transport) throw new Error('SMTP is not configured');
  const expected = config.smtp.contactSender.toLowerCase();
  const token = `sp-sender-check-${crypto.randomBytes(6).toString('hex')}`;

  await transport.verify();
  console.log(`SMTP login ok as ${login.user}`);

  const attachments = attachmentMb
    ? [{
        filename: 'size-check.pdf',
        content: Buffer.concat([Buffer.from('%PDF-1.4\n'), crypto.randomBytes(Math.round(attachmentMb * 1024 * 1024) - 16), Buffer.from('\n%%EOF\n')]),
        contentType: 'application/pdf',
      }]
    : [];

  const info = await transport.sendMail({
    from: contactFrom(),
    replyTo: config.smtp.contactSender,
    to: login.user,
    subject: `[Surely Placed] Sender check ${token}`,
    text: 'Automated check that this mailbox can send as the contact address. Safe to delete.',
    attachments,
  });
  console.log(`Accepted by provider: ${info.accepted.join(', ') || 'none'}; rejected: ${info.rejected.join(', ') || 'none'}; response: ${info.response}`);

  const headers = await readSentFrom(token);
  const from = headers.match(/^From:\s*(.+)$/im)?.[1]?.trim() || '';
  const size = headers.match(/RFC822\.SIZE (\d+)/)?.[1];
  for (const name of ['From', 'Sender', 'Reply-To', 'To', 'Subject']) {
    const line = headers.match(new RegExp(`^${name}:\\s*(.+)$`, 'im'))?.[1]?.trim();
    if (line) console.log(`Stored ${name}: ${line}`);
  }
  if (size) console.log(`Stored message size: ${(Number(size) / 1048576).toFixed(2)} MB`);

  if (from.toLowerCase().includes(`<${expected}>`) || from.toLowerCase() === expected) {
    console.log(`PASS: Gmail kept From as ${expected}`);
    return 0;
  }
  console.log(`FAIL: Gmail rewrote From to "${from}". Add ${expected} as a verified "Send mail as" address of ${login.user}, or set CONTACT_SMTP_USER / CONTACT_SMTP_APP_PASSWORD.`);
  return 2;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  });
