// A fake SMTP submission server for the tests: speaks enough ESMTP (EHLO, STARTTLS, AUTH PLAIN/LOGIN, MAIL, RCPT,
// DATA, QUIT) and keeps every accepted message in memory. Never used in production.
import net from 'node:net';
import tls from 'node:tls';

export function startSmtpSink({ key, cert, implicitTls = false, offerStartTls = false, users = null, authMethods = 'PLAIN LOGIN',
  rejectRcpt = null, rejectReply = () => '550 5.1.1 no such user' } = {}) {
  const messages = [];
  const transcripts = [];
  const handle = (socket, secure) => {
    const log = [];
    transcripts.push(log);
    let buf = '';
    let mode = 'cmd';
    let data = [];
    let msg = { from: null, to: [], authed: null, secure };
    let authStep = null;
    const send = (line) => { log.push(`S: ${line}`); socket.write(`${line}\r\n`); };
    const onLine = (line) => {
      log.push(`C: ${mode === 'data' ? '[data]' : line}`);
      if (mode === 'data') {
        if (line === '.') {
          mode = 'cmd';
          messages.push({ ...msg, data: data.map((l) => (l.startsWith('..') ? l.slice(1) : l)).join('\r\n') + '\r\n' });
          data = [];
          msg = { from: null, to: [], authed: msg.authed, secure: msg.secure };
          send('250 2.0.0 queued');
        } else {
          data.push(line);
        }
        return;
      }
      if (authStep) {
        const v = Buffer.from(line, 'base64').toString('utf8');
        if (authStep === 'user') {
          authStep = { user: v };
          send(`334 ${Buffer.from('Password:').toString('base64')}`);
        } else {
          const ok = !users || users[authStep.user] === v;
          msg.authed = ok ? authStep.user : null;
          authStep = null;
          send(ok ? '235 2.7.0 ok' : '535 5.7.8 bad credentials');
        }
        return;
      }
      const [verb, ...rest] = line.split(' ');
      const arg = rest.join(' ');
      switch (verb.toUpperCase()) {
        case 'EHLO': {
          const caps = ['250-sink.test greets you', '250-8BITMIME'];
          if (offerStartTls && !secure) caps.push('250-STARTTLS');
          if (secure || !offerStartTls) caps.push(`250-AUTH ${authMethods}`);
          caps.push('250 SMTPUTF8');
          caps.forEach(send);
          break;
        }
        case 'STARTTLS': {
          send('220 2.0.0 ready');
          socket.removeAllListeners('data');
          const s2 = new tls.TLSSocket(socket, { isServer: true, key, cert });
          s2.on('data', onData);
          socket = s2;
          secure = true;
          msg.secure = true;
          buf = '';
          break;
        }
        case 'AUTH': {
          const [method, initial] = arg.split(' ');
          if (method.toUpperCase() === 'PLAIN') {
            const [, user, pass] = Buffer.from(initial || '', 'base64').toString('utf8').split('\u0000');
            const ok = !users || users[user] === pass;
            msg.authed = ok ? user : null;
            send(ok ? '235 2.7.0 ok' : '535 5.7.8 bad credentials');
          } else if (method.toUpperCase() === 'LOGIN') {
            authStep = 'user';
            send(`334 ${Buffer.from('Username:').toString('base64')}`);
          } else {
            send('504 5.5.4 unknown');
          }
          break;
        }
        case 'MAIL':
          if (users && !msg.authed) { send('530 5.7.0 authentication required'); break; }
          msg.from = /<([^>]*)>/.exec(arg)?.[1] ?? null;
          send('250 2.1.0 ok');
          break;
        case 'RCPT': {
          const to = /<([^>]*)>/.exec(arg)?.[1];
          if (rejectRcpt && rejectRcpt.test(to)) { send(rejectReply(to)); break; }
          msg.to.push(to);
          send('250 2.1.5 ok');
          break;
        }
        case 'DATA':
          mode = 'data';
          send('354 end with .');
          break;
        case 'QUIT':
          send('221 2.0.0 bye');
          socket.end();
          break;
        default:
          send('502 5.5.2 not implemented');
      }
    };
    const onData = (chunk) => {
      buf += chunk.toString('utf8');
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 2);
        onLine(line);
      }
    };
    socket.on('data', onData);
    socket.on('error', () => {});
    send('220 sink.test ESMTP');
  };
  const server = implicitTls
    ? tls.createServer({ key, cert }, (s) => handle(s, true))
    : net.createServer((s) => handle(s, false));
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ port: server.address().port, messages, transcripts, close: () => new Promise((r) => server.close(() => r())) });
    });
  });
}
