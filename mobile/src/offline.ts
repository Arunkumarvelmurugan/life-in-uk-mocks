// Works without a connection. Signed-in members get:
//  - tests saved on the phone (opened once, or "Save all"), so they open offline;
//  - answers saved on the phone first, then sent to the server when a connection is back.
import { Preferences } from "@capacitor/preferences";
import type { MockTest } from "@/lib/tests";
import { sameIndexSet } from "@/lib/utils";
import { ApiError, api, getToken } from "./api";
import { freeTest } from "./free-test";
import type { LocalProgress } from "./local-progress";

// ---- Saved tests -------------------------------------------------------
// Kept in the web view's storage: it is big, and can simply be downloaded again.

const TEST_PREFIX = "cache:test:";
const LIST_KEY = "cache:tests";

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable: the test just won't be available offline.
  }
}

export const getSavedTest = (id: number) => read<MockTest>(TEST_PREFIX + id);
export const saveTest = (id: number, test: MockTest) => write(TEST_PREFIX + id, test);
export const dropSavedTest = (id: number) => localStorage.removeItem(TEST_PREFIX + id);
/** Mock Test 1 is part of the app itself, so it always counts as saved. */
export const isTestSaved = (id: number) => id === freeTest.id || getSavedTest(id) !== null;

export const getSavedList = <T>() => read<T>(LIST_KEY);
export const saveList = (list: unknown) => write(LIST_KEY, list);

/** Fetches a test from the server and keeps a copy on the phone. */
export async function downloadTest(id: number): Promise<MockTest> {
  const test = await api<MockTest>(`/api/mobile/tests/${id}`);
  saveTest(id, test);
  return test;
}

// ---- Answers waiting to be sent ---------------------------------------
// Kept in the phone's preferences: unlike a saved test, these can't be downloaded again.

type Op = { t: "answer"; testId: number; qi: number; selected: number[] } | { t: "reset"; testId: number };

const QUEUE_KEY = "sync:queue";
const progressKey = (testId: number) => `sync:progress:${testId}`;

// One queue change at a time, so adding an answer can't collide with sending one.
let lock: Promise<unknown> = Promise.resolve();
function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const run = lock.then(fn, fn);
  lock = run.catch(() => undefined);
  return run;
}

async function readQueue(): Promise<Op[]> {
  const { value } = await Preferences.get({ key: QUEUE_KEY });
  try {
    return value ? (JSON.parse(value) as Op[]) : [];
  } catch {
    return [];
  }
}
const writeQueue = (ops: Op[]) =>
  ops.length > 0 ? Preferences.set({ key: QUEUE_KEY, value: JSON.stringify(ops) }) : Preferences.remove({ key: QUEUE_KEY });

/** Tests that have changes not yet sent to the server. */
export async function pendingTestIds(): Promise<Set<number>> {
  return new Set((await readQueue()).map((op) => op.testId));
}

export async function getSyncedProgress(testId: number): Promise<LocalProgress | null> {
  const { value } = await Preferences.get({ key: progressKey(testId) });
  try {
    return value ? (JSON.parse(value) as LocalProgress) : null;
  } catch {
    return null;
  }
}

export const setSyncedProgress = (testId: number, progress: LocalProgress | null) =>
  progress === null
    ? Preferences.remove({ key: progressKey(testId) })
    : Preferences.set({ key: progressKey(testId), value: JSON.stringify(progress) });

export async function recordAnswer(testId: number, qi: number, selected: number[]): Promise<LocalProgress> {
  const previous = await getSyncedProgress(testId);
  const next: LocalProgress = { answers: { ...previous?.answers, [qi]: selected }, score: null, completedAt: null };
  await setSyncedProgress(testId, next);
  await exclusive(async () => writeQueue([...(await readQueue()), { t: "answer", testId, qi, selected }]));
  void flushQueue();
  return next;
}

export async function recordReset(testId: number) {
  await setSyncedProgress(testId, null);
  // A reset wipes the test, so earlier unsent answers for it no longer matter.
  await exclusive(async () => {
    const rest = (await readQueue()).filter((op) => op.testId !== testId);
    await writeQueue([...rest, { t: "reset", testId }]);
  });
  void flushQueue();
}

let flushing: Promise<void> | null = null;
/** Sends waiting changes, oldest first. Stops quietly if there is no connection. */
export function flushQueue(): Promise<void> {
  flushing ??= sendQueue().finally(() => {
    flushing = null;
  });
  return flushing;
}

async function sendQueue() {
  if (!(await getToken())) return;
  for (;;) {
    const [op] = await readQueue();
    if (!op) return;
    try {
      if (op.t === "answer") {
        await api(`/api/mobile/tests/${op.testId}/answers`, { method: "POST", body: { questionIndex: op.qi, selected: op.selected } });
      } else {
        await api(`/api/mobile/tests/${op.testId}/progress`, { method: "DELETE" });
      }
    } catch (err) {
      const retryLater = err instanceof ApiError && (err.status === 0 || err.status === 401 || err.status >= 500);
      if (retryLater) return;
      // Anything else (no access any more, unknown test) can never be saved: drop it.
    }
    await exclusive(async () => writeQueue((await readQueue()).slice(1)));
  }
}

/**
 * Keeps a copy of the member's answers on the phone, so each test shows the right progress
 * offline too. Tests with changes still waiting to be sent are left alone: the phone's copy is newer.
 */
export async function snapshotProgress(tests: { id: number; locked: boolean; answered: number }[]) {
  const pending = await pendingTestIds();
  for (const t of tests) {
    if (t.locked || pending.has(t.id)) continue;
    try {
      if (t.answered === 0) {
        await setSyncedProgress(t.id, null);
        continue;
      }
      const { progress } = await api<{ progress: LocalProgress | null }>(`/api/mobile/tests/${t.id}/progress`);
      // The member may have answered something while this was loading.
      if (!(await pendingTestIds()).has(t.id)) await setSyncedProgress(t.id, progress);
    } catch (err) {
      if (err instanceof ApiError && err.isOffline) return;
    }
  }
}

/** The list screen's numbers, with changes still waiting to be sent applied on top. */
export async function withPendingProgress<T extends { id: number; questionCount: number; answered: number; score: number | null }>(
  tests: T[]
): Promise<T[]> {
  const pending = await pendingTestIds();
  if (pending.size === 0) return tests;
  return Promise.all(
    tests.map(async (t) => {
      if (!pending.has(t.id)) return t;
      const progress = await getSyncedProgress(t.id);
      const answers = progress?.answers ?? {};
      const answered = Object.keys(answers).length;
      const test = t.id === freeTest.id ? freeTest : getSavedTest(t.id);
      const score =
        answered === t.questionCount && test
          ? test.questions.filter((q, i) => answers[i] && sameIndexSet(answers[i], q.correctIndexes)).length
          : answered === 0
            ? null
            : t.score;
      return { ...t, answered, score };
    })
  );
}

/** Forget everything belonging to the signed-in member (sign out, account deleted). */
export async function clearMemberData() {
  const { keys } = await Preferences.keys();
  await Promise.all(keys.filter((k) => k === QUEUE_KEY || k.startsWith("sync:progress:")).map((key) => Preferences.remove({ key })));
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith("cache:"))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // Nothing saved.
  }
}
