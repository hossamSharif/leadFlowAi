import { ISender, SendResult, SenderStatus } from './types';

export class ManualSender implements ISender {
  async sendMessage(phone: string, text: string, _media?: Buffer): Promise<SendResult> {
    const cleanPhone = phone.replace(/\D/g, '');
    const waUrl = `https://web.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(text)}`;
    return {
      success: true,
      mode: 'manual',
      waUrl,
      sentAt: new Date().toISOString(),
    };
  }

  getStatus(): SenderStatus {
    return {
      mode: 'manual',
      connected: true,
      connectionState: 'connected',
    };
  }
}
