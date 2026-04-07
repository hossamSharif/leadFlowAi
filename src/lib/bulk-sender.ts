import { getDB, getDailySendCount, incrementDailySendCount } from './db';
import { getSender, getBaileysSender } from './sender';
import { SendProgress, SenderMode } from './types';
import fs from 'fs';
import path from 'path';

const DAILY_HARD_LIMIT = 50;
const DAILY_WARNING_THRESHOLD = 40;
const MIN_DELAY_SECONDS = 30;
const MAX_DELAY_SECONDS = 90;

const activeSends = new Map<string, SendProgress>();
let shouldStop = false;
let isPaused = false;
let activeJobId: string | null = null;

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function randomDelay(): number {
  return (MIN_DELAY_SECONDS + Math.random() * (MAX_DELAY_SECONDS - MIN_DELAY_SECONDS)) * 1000;
}

export async function startBulkSend(
  jobId: string,
  message: string,
  mode: SenderMode,
  imageId?: string
): Promise<{ success: boolean; error?: string }> {
  if (activeJobId) {
    return { success: false, error: 'Another bulk send is already active' };
  }

  const db = getDB();
  const leads = db
    .prepare(
      "SELECT id, name, phone FROM leads WHERE job_id = ? AND outreach_status = 'pending' AND phone IS NOT NULL AND phone != ''"
    )
    .all(jobId) as { id: number; name: string; phone: string }[];

  if (leads.length === 0) {
    return { success: false, error: 'No pending leads with phone numbers' };
  }

  activeJobId = jobId;
  shouldStop = false;
  isPaused = false;

  const progress: SendProgress = {
    status: 'running',
    total: leads.length,
    sent: 0,
    failed: 0,
    skipped: 0,
    currentLeadName: '',
    eta: '',
  };
  activeSends.set(jobId, progress);

  // Load image buffer once before the loop
  let imageBuffer: Buffer | undefined;
  if (imageId && mode === 'auto') {
    const imagesDir = path.join(process.cwd(), 'data', 'outreach-images');
    const files = fs.existsSync(imagesDir) ? fs.readdirSync(imagesDir) : [];
    const match = files.find((f) => f.startsWith(imageId));
    if (match) {
      imageBuffer = fs.readFileSync(path.join(imagesDir, match));
    }
  }

  // Fire-and-forget — run in background
  (async () => {
    const startTime = Date.now();

    for (let i = 0; i < leads.length; i++) {
      if (shouldStop) {
        progress.status = 'stopped';
        break;
      }

      // Handle pause
      while (isPaused && !shouldStop) {
        progress.status = 'paused';
        activeSends.set(jobId, { ...progress });
        await delay(1000);
      }
      if (shouldStop) {
        progress.status = 'stopped';
        break;
      }
      progress.status = 'running';

      const lead = leads[i];
      progress.currentLeadName = lead.name || 'Unknown';

      // Check daily limit
      const dailyCount = getDailySendCount();
      if (dailyCount >= DAILY_HARD_LIMIT) {
        progress.status = 'stopped';
        progress.error = `Daily limit reached (${DAILY_HARD_LIMIT})`;
        break;
      }
      if (dailyCount >= DAILY_WARNING_THRESHOLD && !isPaused) {
        isPaused = true;
        progress.status = 'paused';
        progress.error = `Warning: ${dailyCount} messages sent today (threshold: ${DAILY_WARNING_THRESHOLD}). Paused — resume to continue.`;
        activeSends.set(jobId, { ...progress });
        while (isPaused && !shouldStop) {
          await delay(1000);
        }
        if (shouldStop) {
          progress.status = 'stopped';
          break;
        }
        progress.status = 'running';
        progress.error = undefined;
      }

      // Check WhatsApp connection for auto mode
      if (mode === 'auto') {
        const waStatus = getBaileysSender().getStatus();
        if (!waStatus.connected) {
          isPaused = true;
          progress.status = 'paused';
          progress.error = 'WhatsApp disconnected — reconnect to continue';
          activeSends.set(jobId, { ...progress });
          while (isPaused && !shouldStop) {
            const recheck = getBaileysSender().getStatus();
            if (recheck.connected) {
              isPaused = false;
              break;
            }
            await delay(2000);
          }
          if (shouldStop) {
            progress.status = 'stopped';
            break;
          }
          progress.status = 'running';
          progress.error = undefined;
        }
      }

      // Prepare message with placeholders
      const personalizedMsg = message
        .replace(/\{name\}/g, lead.name || '')
        .replace(/\{business\}/g, lead.name || '');

      // Send
      const sender = getSender(mode);
      const result = await sender.sendMessage(lead.phone, personalizedMsg, imageBuffer);

      if (result.success) {
        progress.sent++;
        incrementDailySendCount();
        try {
          db.prepare(
            "UPDATE leads SET outreach_status = 'sent', message_sent_at = ? WHERE id = ?"
          ).run(new Date().toISOString(), lead.id);
        } catch {}
      } else {
        progress.failed++;
      }

      // Update ETA
      const elapsed = Date.now() - startTime;
      const processed = progress.sent + progress.failed + progress.skipped;
      const remaining = progress.total - processed;
      if (processed > 0) {
        const avgTime = elapsed / processed;
        const etaMs = avgTime * remaining;
        const etaMin = Math.ceil(etaMs / 60000);
        progress.eta = `~${etaMin} min`;
      }

      activeSends.set(jobId, { ...progress });

      // Delay between messages (skip delay on last message)
      if (i < leads.length - 1 && !shouldStop) {
        await delay(randomDelay());
      }
    }

    if (progress.status === 'running') {
      progress.status = 'completed';
    }
    progress.currentLeadName = '';
    activeSends.set(jobId, { ...progress });
    activeJobId = null;
  })();

  return { success: true };
}

export function getSendProgress(jobId: string): SendProgress | null {
  return activeSends.get(jobId) || null;
}

export function stopBulkSend(): void {
  shouldStop = true;
  isPaused = false;
}

export function pauseBulkSend(): void {
  isPaused = true;
}

export function resumeBulkSend(): void {
  isPaused = false;
}
