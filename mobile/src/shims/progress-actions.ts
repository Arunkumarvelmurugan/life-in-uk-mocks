// Stands in for the website's server actions inside the shared test screen.
// Signed in: progress belongs to the same account as the website. It is saved on the
// phone first and sent to the server when there is a connection (see offline.ts).
// Signed out: it is kept on the phone (Mock Test 1 only).
import { ApiError, api, getToken } from "../api";
import { clearLocalProgress, getLocalProgress, saveLocalProgress } from "../local-progress";
import {
  flushQueue,
  getSyncedProgress,
  pendingTestIds,
  recordAnswer,
  recordReset,
  setSyncedProgress,
} from "../offline";

export interface TestProgressRow {
  answers: Record<number, number[]>;
  score: number | null;
  completedAt: string | null;
}

export async function getProgressForTest(testId: number): Promise<TestProgressRow | null> {
  if (!(await getToken())) return getLocalProgress(testId);

  await flushQueue();
  // Changes still waiting to be sent are newer than whatever the server has.
  if (!(await pendingTestIds()).has(testId)) {
    try {
      const { progress } = await api<{ progress: TestProgressRow | null }>(`/api/mobile/tests/${testId}/progress`);
      await setSyncedProgress(testId, progress);
      return progress;
    } catch (err) {
      if (!(err instanceof ApiError && err.isOffline)) throw err;
    }
  }
  return getSyncedProgress(testId);
}

export async function submitAnswer(testId: number, questionIndex: number, selected: number[]) {
  if (!(await getToken())) {
    const previous = await getLocalProgress(testId);
    const next: TestProgressRow = {
      answers: { ...previous?.answers, [questionIndex]: selected },
      score: null,
      completedAt: null,
    };
    await saveLocalProgress(testId, next);
    return next;
  }
  return recordAnswer(testId, questionIndex, selected);
}

export async function resetTestProgress(testId: number) {
  if (!(await getToken())) return clearLocalProgress(testId);
  await recordReset(testId);
}
