export type SenderMode = 'manual' | 'auto';

export interface SendResult {
  success: boolean;
  mode: SenderMode;
  waUrl?: string;
  messageId?: string;
  error?: string;
  sentAt: string;
}

export type ConnectionState = 'disconnected' | 'connecting' | 'qr_needed' | 'connected';

export interface SenderStatus {
  mode: SenderMode;
  connected: boolean;
  qrCode?: string;
  connectionState: ConnectionState;
}

export interface ISender {
  sendMessage(phone: string, text: string, media?: Buffer): Promise<SendResult>;
  getStatus(): SenderStatus;
}
