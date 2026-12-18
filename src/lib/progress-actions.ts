"use server";

import { auth } from "@/auth";
import * as service from "@/lib/progress-service";

// A declaration, not a re-export: a "use server" file may only export
// functions, and a re-export confuses the bundler (an interface is erased).
export interface TestProgressRow {
  answers: Record<number, number[]>;
  score: number | null;
  completedAt: string | null;
}

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Not authenticated");
  }
  return session.user.id;
}

// The rules live in progress-service.ts (shared with the mobile API); these
// are the website's Server Actions, which identify the user from the cookie.

export async function getProgressForTest(testId: number): Promise<TestProgressRow | null> {
  return service.getProgressForTest(await requireUserId(), testId);
}

export async function getAllProgress(): Promise<Record<number, TestProgressRow>> {
  return service.getAllProgress(await requireUserId());
}

export async function submitAnswer(
  testId: number,
  questionIndex: number,
  selectedOptions: number[]
) {
  return service.submitAnswer(await requireUserId(), testId, questionIndex, selectedOptions);
}

export async function resetTestProgress(testId: number) {
  return service.resetTestProgress(await requireUserId(), testId);
}
