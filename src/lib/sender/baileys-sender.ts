import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  WASocket,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import * as QRCode from 'qrcode';
import path from 'path';
import fs from 'fs';
import { ISender, SendResult, SenderStatus, ConnectionState } from './types';

const SESSION_DIR = path.join(process.cwd(), 'data', 'wa-session');

class BaileysSender implements ISender {
  private sock: WASocket | null = null;
  private connectionState: ConnectionState = 'disconnected';
  private currentQR: string | undefined;
  private connecting = false;
  private qrRetryCount = 0;
  private maxQrRetries = 5;

  async initConnection(): Promise<void> {
    if (this.connecting || this.connectionState === 'connected') return;
    this.connecting = true;
    this.connectionState = 'connecting';
    this.qrRetryCount = 0;

    if (!fs.existsSync(SESSION_DIR)) {
      fs.mkdirSync(SESSION_DIR, { recursive: true });
    }

    try {
      let version: [number, number, number];
      try {
        const fetched = await fetchLatestBaileysVersion();
        version = fetched.version;
      } catch (vErr) {
        console.error('[BaileysSender] fetchLatestBaileysVersion failed, using fallback:', vErr);
        version = [2, 3000, 1015901307];
      }

      const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);

      this.sock = makeWASocket({
        auth: state,
        version,
        browser: ['Maps Lead Scraper', 'Chrome', '22.0'],
        logger: pino({ level: 'silent' }) as any,
        connectTimeoutMs: 30000,
      });

      this.sock.ev.on('creds.update', saveCreds);

      this.sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          this.qrRetryCount++;
          try {
            this.currentQR = await QRCode.toDataURL(qr);
          } catch {
            this.currentQR = undefined;
          }
          this.connectionState = 'qr_needed';
          this.connecting = false;
        }

        if (connection === 'open') {
          this.connectionState = 'connected';
          this.currentQR = undefined;
          this.connecting = false;
          this.qrRetryCount = 0;
        }

        if (connection === 'close') {
          this.connecting = false;
          const reason = (lastDisconnect?.error as Boom)?.output?.statusCode;

          if (reason === DisconnectReason.loggedOut) {
            // User logged out — clear session, stay disconnected
            this.clearSession();
            this.connectionState = 'disconnected';
            this.currentQR = undefined;
            this.sock = null;
          } else if (reason === DisconnectReason.restartRequired) {
            // Baileys needs restart — auto-reconnect
            this.sock = null;
            this.initConnection();
          } else if (this.qrRetryCount < this.maxQrRetries && this.connectionState === 'qr_needed') {
            // QR expired — reconnect to get a fresh QR
            this.sock = null;
            this.initConnection();
          } else {
            // Other disconnect — don't auto-reconnect, let user retry
            this.connectionState = 'disconnected';
            this.currentQR = undefined;
            this.sock = null;
          }
        }
      });
    } catch (err) {
      this.connecting = false;
      this.connectionState = 'disconnected';
      this.sock = null;
      console.error('[BaileysSender] initConnection error:', err);
    }
  }

  async sendMessage(phone: string, text: string, media?: Buffer): Promise<SendResult> {
    if (!this.sock || this.connectionState !== 'connected') {
      return {
        success: false,
        mode: 'auto',
        error: 'WhatsApp not connected',
        sentAt: new Date().toISOString(),
      };
    }

    try {
      const cleanPhone = phone.replace(/\D/g, '');
      const jid = `${cleanPhone}@s.whatsapp.net`;
      const result = await this.sock.sendMessage(jid, media ? { image: media, caption: text } : { text });
      return {
        success: true,
        mode: 'auto',
        messageId: result?.key?.id || undefined,
        sentAt: new Date().toISOString(),
      };
    } catch (err: any) {
      return {
        success: false,
        mode: 'auto',
        error: err?.message || 'Failed to send message',
        sentAt: new Date().toISOString(),
      };
    }
  }

  getStatus(): SenderStatus {
    return {
      mode: 'auto',
      connected: this.connectionState === 'connected',
      qrCode: this.currentQR,
      connectionState: this.connectionState,
    };
  }

  async disconnect(): Promise<void> {
    if (this.sock) {
      try {
        await this.sock.logout();
      } catch {}
      try {
        this.sock.end(undefined);
      } catch {}
      this.sock = null;
    }
    this.clearSession();
    this.connectionState = 'disconnected';
    this.currentQR = undefined;
    this.connecting = false;
    this.qrRetryCount = 0;
  }

  private clearSession() {
    try {
      if (fs.existsSync(SESSION_DIR)) {
        fs.rmSync(SESSION_DIR, { recursive: true, force: true });
      }
    } catch {}
  }
}

// Use globalThis to survive Next.js HMR in dev mode
const globalKey = '__baileysSenderInstance__' as const;

declare global {
  // eslint-disable-next-line no-var
  var __baileysSenderInstance__: BaileysSender | undefined;
}

export function getBaileysSender(): BaileysSender {
  if (!globalThis[globalKey]) {
    globalThis[globalKey] = new BaileysSender();
  }
  return globalThis[globalKey];
}
