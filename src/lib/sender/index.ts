import { ISender, SenderMode } from './types';
import { ManualSender } from './manual-sender';
import { getBaileysSender } from './baileys-sender';

let manualSender: ManualSender | null = null;

export function getSender(mode: SenderMode): ISender {
  if (mode === 'auto') {
    return getBaileysSender();
  }
  if (!manualSender) {
    manualSender = new ManualSender();
  }
  return manualSender;
}

export { getBaileysSender } from './baileys-sender';
export type { SenderMode, SendResult, SenderStatus, ISender, ConnectionState } from './types';
