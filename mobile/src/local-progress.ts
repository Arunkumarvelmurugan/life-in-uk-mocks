// Progress kept on the phone, for people who haven't signed in (Mock Test 1 only).
import { Preferences } from "@capacitor/preferences";

export interface LocalProgress {
  answers: Record<number, number[]>;
  score: number | null;
  completedAt: string | null;
}

const key = (testId: number) => `progress:${testId}`;

export async function getLocalProgress(testId: number): Promise<LocalProgress | null> {
  const { value } = await Preferences.get({ key: key(testId) });
  if (!value) return null;
  try {
    return JSON.parse(value) as LocalProgress;
  } catch {
    return null;
  }
}

export const saveLocalProgress = (testId: number, progress: LocalProgress) =>
  Preferences.set({ key: key(testId), value: JSON.stringify(progress) });

export const clearLocalProgress = (testId: number) => Preferences.remove({ key: key(testId) });
