import { sendMsg91Sms } from './msg91Service.ts';
import { sendWhatsAppTemplateMessage } from './whatsappService.ts';
import { logEvent } from '../lib/logger.ts';

export type NotificationChannel = 'whatsapp' | 'sms' | 'in_app' | 'email';

export interface NotificationDispatchRequest {
  societyId: string;
  eventType:
    | 'visitor_arrival'
    | 'maintenance_bill'
    | 'payment_receipt'
    | 'complaint_update'
    | 'emergency_alert'
    | 'amc_expiry'
    | 'announcement';
  recipientPhone?: string;
  recipientEmail?: string;
  recipientUid?: string;
  templateName: string;
  smsTemplateId?: string;
  variables: Record<string, string>;
  title: string;
  body: string;
  channels?: NotificationChannel[];
  idempotencyKey?: string;
}

export interface NotificationDeliveryLog {
  id: string;
  timestamp: string;
  societyId: string;
  eventType: string;
  idempotencyKey: string;
  attemptedChannels: Array<{
    channel: NotificationChannel;
    status: 'delivered' | 'failed' | 'skipped';
    providerRef?: string;
    error?: string;
  }>;
  finalChannel: NotificationChannel | 'none';
  estimatedCostInr: number;
}

export interface SocietyNotificationPreferences {
  societyId: string;
  enableWhatsApp: boolean;
  enableSmsFallback: boolean;
  enableInApp: boolean;
  enableEmail: boolean;
}

const deliveryLogs: NotificationDeliveryLog[] = [];
const inAppInbox: Array<{
  id: string;
  societyId: string;
  recipientUid?: string;
  title: string;
  body: string;
  eventType: string;
  createdAt: string;
  read: boolean;
}> = [];
const societyPrefs = new Map<string, SocietyNotificationPreferences>();
const idempotencyRegistry = new Map<string, NotificationDeliveryLog>();

export function resetNotificationEngineForTests(): void {
  deliveryLogs.length = 0;
  inAppInbox.length = 0;
  societyPrefs.clear();
  idempotencyRegistry.clear();
}

export function getSocietyNotificationPreferences(societyId: string): SocietyNotificationPreferences {
  return (
    societyPrefs.get(societyId) ?? {
      societyId,
      enableWhatsApp: true,
      enableSmsFallback: true,
      enableInApp: true,
      enableEmail: false,
    }
  );
}

export function updateSocietyNotificationPreferences(prefs: SocietyNotificationPreferences): SocietyNotificationPreferences {
  societyPrefs.set(prefs.societyId, { ...prefs });
  return { ...prefs };
}

export function getNotificationLogs(societyId?: string): NotificationDeliveryLog[] {
  return societyId ? deliveryLogs.filter((l) => l.societyId === societyId).slice(0, 50) : deliveryLogs.slice(0, 50);
}

export function getInAppNotifications(societyId: string) {
  return inAppInbox.filter((n) => n.societyId === societyId).slice(0, 40);
}

export async function dispatchNotification(req: NotificationDispatchRequest): Promise<{
  ok: boolean;
  duplicate?: boolean;
  log: NotificationDeliveryLog;
}> {
  const idemKey =
    req.idempotencyKey ||
    `${req.societyId}:${req.eventType}:${req.recipientPhone || req.recipientUid || 'broadcast'}:${req.templateName}`;

  if (idempotencyRegistry.has(idemKey)) {
    return { ok: true, duplicate: true, log: idempotencyRegistry.get(idemKey)! };
  }

  const prefs = getSocietyNotificationPreferences(req.societyId);
  const channelOrder: NotificationChannel[] = req.channels ?? ['whatsapp', 'sms', 'in_app'];
  const attempts: NotificationDeliveryLog['attemptedChannels'] = [];
  let finalChannel: NotificationChannel | 'none' = 'none';
  let estimatedCostInr = 0;

  for (const channel of channelOrder) {
    if (channel === 'whatsapp') {
      if (!prefs.enableWhatsApp || !req.recipientPhone) {
        attempts.push({ channel, status: 'skipped', error: !prefs.enableWhatsApp ? 'Disabled by preference' : 'No phone number' });
        continue;
      }
      const res = await sendWhatsAppTemplateMessage({
        societyId: req.societyId,
        to: req.recipientPhone,
        templateName: req.templateName,
        bodyParameters: Object.values(req.variables),
        idempotencyKey: `wa:${idemKey}`,
      });
      if (res.ok) {
        attempts.push({ channel, status: 'delivered', providerRef: res.wamid });
        finalChannel = 'whatsapp';
        estimatedCostInr += 0.35;
        break; // Primary external channel succeeded; still store in-app below
      }
      attempts.push({ channel, status: 'failed', error: res.error });
    } else if (channel === 'sms') {
      if (!prefs.enableSmsFallback || !req.recipientPhone) {
        attempts.push({ channel, status: 'skipped', error: !prefs.enableSmsFallback ? 'Disabled by preference' : 'No phone number' });
        continue;
      }
      const res = await sendMsg91Sms({
        societyId: req.societyId,
        mobile: req.recipientPhone,
        templateId: req.smsTemplateId,
        variables: req.variables,
        idempotencyKey: `sms:${idemKey}`,
      });
      if (res.ok) {
        attempts.push({ channel, status: 'delivered', providerRef: res.requestId });
        finalChannel = 'sms';
        estimatedCostInr += 0.2;
        break;
      }
      attempts.push({ channel, status: 'failed', error: res.error });
    } else if (channel === 'email') {
      attempts.push({ channel, status: 'skipped', error: 'Transactional Email SMTP provider not configured.' });
    } else if (channel === 'in_app') {
      if (!prefs.enableInApp) {
        attempts.push({ channel, status: 'skipped', error: 'Disabled by preference' });
        continue;
      }
      const inAppId = `inapp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      inAppInbox.unshift({
        id: inAppId,
        societyId: req.societyId,
        recipientUid: req.recipientUid,
        title: req.title,
        body: req.body,
        eventType: req.eventType,
        createdAt: new Date().toISOString(),
        read: false,
      });
      attempts.push({ channel, status: 'delivered', providerRef: inAppId });
      if (finalChannel === 'none') finalChannel = 'in_app';
    }
  }

  // Always record in-app notification if requested or enabled and not yet recorded
  if (prefs.enableInApp && !attempts.some((a) => a.channel === 'in_app')) {
    const inAppId = `inapp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    inAppInbox.unshift({
      id: inAppId,
      societyId: req.societyId,
      recipientUid: req.recipientUid,
      title: req.title,
      body: req.body,
      eventType: req.eventType,
      createdAt: new Date().toISOString(),
      read: false,
    });
    attempts.push({ channel: 'in_app', status: 'delivered', providerRef: inAppId });
    if (finalChannel === 'none') finalChannel = 'in_app';
  }

  const log: NotificationDeliveryLog = {
    id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    societyId: req.societyId,
    eventType: req.eventType,
    idempotencyKey: idemKey,
    attemptedChannels: attempts,
    finalChannel,
    estimatedCostInr,
  };

  deliveryLogs.unshift(log);
  idempotencyRegistry.set(idemKey, log);

  logEvent('INFO', 'notificationEngine', 'Notification dispatch completed', {
    societyId: req.societyId,
    eventType: req.eventType,
    finalChannel,
  });

  return { ok: finalChannel !== 'none', log };
}
