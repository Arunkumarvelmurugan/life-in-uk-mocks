import { useEffect, useState } from "react";
import { loadReminder, remindersSupported, saveReminder, type ReminderSettings } from "../reminders";

const pad = (n: number) => String(n).padStart(2, "0");

export function Reminders() {
  const [settings, setSettings] = useState<ReminderSettings | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    loadReminder().then(setSettings);
  }, []);

  async function change(next: ReminderSettings) {
    setMessage(null);
    setSettings(next);
    try {
      if ((await saveReminder(next)) === "denied") {
        setSettings({ ...next, enabled: false });
        setMessage("Notifications are turned off for this app. Turn them on in your phone's settings, then try again.");
      }
    } catch {
      setSettings({ ...next, enabled: false });
      setMessage("Couldn't set the reminder. Please try again.");
    }
  }

  if (!settings) return null;
  const supported = remindersSupported();

  return (
    <section>
      <h2 className="border-b-2 border-foreground pb-3 text-2xl font-normal">Daily reminder</h2>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
        A short notification at a time you choose, to keep your practice regular. It stays on your phone.
      </p>

      <div className="mt-4 flex min-h-12 items-center justify-between gap-4">
        <span id="reminder-label" className="font-medium">
          Remind me every day
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={settings.enabled}
          aria-labelledby="reminder-label"
          disabled={!supported}
          onClick={() => change({ ...settings, enabled: !settings.enabled })}
          className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors disabled:opacity-50 ${
            settings.enabled ? "border-primary bg-primary" : "border-card-border bg-muted"
          }`}
        >
          <span
            className={`absolute left-0 top-0.5 size-5.5 rounded-full bg-white shadow transition-transform ${
              settings.enabled ? "translate-x-5.5" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>

      <label className="mt-2 flex min-h-12 items-center justify-between gap-4">
        <span className="font-medium">Time</span>
        <input
          type="time"
          value={`${pad(settings.hour)}:${pad(settings.minute)}`}
          disabled={!supported}
          onChange={(event) => {
            const [hour, minute] = event.target.value.split(":").map(Number);
            if (Number.isInteger(hour) && Number.isInteger(minute)) change({ ...settings, hour, minute });
          }}
          className="h-11 rounded-btn border border-card-border bg-card px-3 disabled:opacity-50"
        />
      </label>

      {!supported && <p className="mt-2 text-sm text-muted-foreground">Reminders work in the phone app.</p>}
      {message && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {message}
        </p>
      )}
    </section>
  );
}
