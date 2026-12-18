// Stands in for the website's server actions inside the shared test screen.
// Signed in: progress lives on the server, in the same account as the website.
// Signed out: it is kept on the phone (Mock Test 1 only).
import { api, getToken } from "../api";
import { clearLocalProgress, getLocalProgress, saveLocalProgress } from "../local-progress";

export interface TestProgressRow {
  answers: Record<number, number[]>;
  score: number | null;
  completedAt: string | null;
}

export async function getProgressForTest(testId: number): Promise<TestProgressRow | null> {
  if (!(await getToken())) return getLocalProgress(testId);
  const { progress } = await api<{ progress: TestProgressRow | null }>(`/api/mobile/tests/${testId}/progress`);
  return progress;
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
  const { progress } = await api<{ progress: TestProgressRow }>(`/api/mobile/tests/${testId}/answers`, {
    method: "POST",
    body: { questionIndex, selected },
  });
  return progress;
}

export async function resetTestProgress(testId: number) {
  if (!(await getToken())) return clearLocalProgress(testId);
  await api(`/api/mobile/tests/${testId}/progress`, { method: "DELETE" });
}
