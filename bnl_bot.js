const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const phoneNumber = '84763437779';
async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth_info');
  const sock = makeWASocket({ auth: state, printQRInTerminal: false });
  sock.ev.on('creds.update', saveCreds);
  let pairingDone = false;
  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr && !pairingDone) {
      pairingDone = true;
      try {
        const code = await sock.requestPairingCode(phoneNumber.replace(/\D/g, ''));
        console.log('8 LETTER CODE:', code);
      } catch (e) {
        console.log('Code nahi aaya, fir se try kar');
        pairingDone = false;
      }
    }
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) start();
    } else if (connection === 'open') {
      console.log('BOT CONNECTED! Ho gaya!');
    }
  });
  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message) return;
    const from = msg.key.remoteJid;
    if (!from.endsWith('@g.us')) return;
    const text = msg.message?.conversation || msg.message?.extendedTextMessage?.text || '';
    if (!text.startsWith('.bot') && !text.startsWith('.bnl')) return;
    const parts = text.split(/\s+/);
    if (text.includes('add')) {
      let num = parts.slice(2).join('').replace(/\D/g, '');
      if (num.length < 7) {
        await sock.sendMessage(from, { text: 'Sahi number likh: .bnl add 919288432373' });
        return;
      }
      try {
        await sock.groupParticipantsUpdate(from, [num + '@s.whatsapp.net'], 'add');
        await sock.sendMessage(from, { text: 'Add kar diya gaya hai!' });
      } catch (e) {
        await sock.sendMessage(from, { text: 'Add nahi hua. Number galat hai ya usne group add band rakha hai' });
      }
      return;
    }
    if (!text.includes('remove') && !text.includes('promote')) return;
    const list = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    if (!list.length) {
      await sock.sendMessage(from, { text: 'Tag karke likh' });
      return;
    }
    const target = list[0];
    const num = target.split('@')[0];
    try {
      if (text.includes('remove')) {
        await sock.groupParticipantsUpdate(from, [target], 'remove');
        await sock.sendMessage(from, { text: '@' + num + ' ko group se remove kar diya gaya hai!', mentions: [target] });
      } else if (text.includes('promote')) {
        await sock.groupParticipantsUpdate(from, [target], 'promote');
        await sock.sendMessage(from, { text: '@' + num + ' ko admin bana diya gaya hai!', mentions: [target] });
      }
    } catch (e) {
      await sock.sendMessage(from, { text: 'Nahi hua. Bot ko pehle admin bana!' });
    }
  });
}
start();
