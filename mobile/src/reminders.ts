// A daily "time to practise" notification, made by the phone itself (no server involved).
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Preferences } from "@capacitor/preferences";

export interface ReminderSettings {
  enabled: boolean;
  hour: number;
  minute: number;
}

const KEY = "reminder:settings";
const NOTIFICATION_ID = 1;
const CHANNEL = "study-reminders";
const DEFAULTS: ReminderSettings = { enabled: false, hour: 19, minute: 0 };

export const remindersSupported = () => Capacitor.isNativePlatform();

export async function loadReminder(): Promise<ReminderSettings> {
  const { value } = await Preferences.get({ key: KEY });
  try {
    return value ? { ...DEFAULTS, ...JSON.parse(value) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

async function schedule({ hour, minute }: ReminderSettings) {
  await LocalNotifications.createChannel({
    id: CHANNEL,
    name: "Study reminders",
    description: "A daily nudge to practise",
    importance: 3,
  });
  await LocalNotifications.cancel({ notifications: [{ id: NOTIFICATION_ID }] });
  await LocalNotifications.schedule({
    notifications: [
      {
        id: NOTIFICATION_ID,
        title: "Time for some practice",
        body: "A few questions today keeps the Life in the UK test easy.",
        channelId: CHANNEL,
        // A daily nudge needn't be to-the-second, so no exact-alarm permission (and no settings detour).
        isExactNotification: false,
        schedule: { on: { hour, minute }, allowWhileIdle: true },
      },
    ],
  });
}

/**
 * Turns the reminder on, off, or moves it to another time.
 * Resolves "denied" when the phone's notification permission isn't given.
 */
export async function saveReminder(settings: ReminderSettings): Promise<"ok" | "denied"> {
  if (settings.enabled) {
    let permission = await LocalNotifications.checkPermissions();
    if (permission.display !== "granted") permission = await LocalNotifications.requestPermissions();
    if (permission.display !== "granted") {
      await Preferences.set({ key: KEY, value: JSON.stringify({ ...settings, enabled: false }) });
      return "denied";
    }
    await schedule(settings);
  } else {
    await LocalNotifications.cancel({ notifications: [{ id: NOTIFICATION_ID }] });
  }
  await Preferences.set({ key: KEY, value: JSON.stringify(settings) });
  return "ok";
}

/** At start-up: make sure a reminder that is switched on is still scheduled. */
export async function restoreReminder() {
  if (!remindersSupported()) return;
  const settings = await loadReminder();
  if (!settings.enabled) return;
  const permission = await LocalNotifications.checkPermissions();
  if (permission.display === "granted") await schedule(settings);
}
