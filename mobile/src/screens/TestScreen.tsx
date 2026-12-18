import { useEffect, useState } from "react";
import { TestTakingClient } from "@/app/mock-tests/[testId]/test-taking-client";
import type { MockTest } from "@/lib/tests";
import { buttonClass } from "@/lib/ui";
import { ApiError } from "../api";
import { freeTest } from "../free-test";
import { navigate } from "../navigation";
import { downloadTest, dropSavedTest, getSavedTest } from "../offline";
import { getProgressForTest, type TestProgressRow } from "../shims/progress-actions";

type Loaded =
  | { status: "loading" }
  | { status: "ready"; test: MockTest; progress: TestProgressRow | null }
  | { status: "error"; message: string };

/** Mock Test 1 is inside the app; others come from the phone's saved copy, else from the server. */
async function loadTest(id: number): Promise<MockTest> {
  if (id === freeTest.id) return freeTest;
  const saved = getSavedTest(id);
  if (saved) {
    // Refresh the saved copy quietly; it also drops it if the membership has ended.
    downloadTest(id).catch((err) => {
      if (err instanceof ApiError && err.status === 403) dropSavedTest(id);
    });
    return saved;
  }
  return downloadTest(id);
}

export function TestScreen({ id }: { id: number }) {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [test, progress] = await Promise.all([loadTest(id), getProgressForTest(id)]);
        if (!cancelled) setLoaded({ status: "ready", test, progress });
      } catch (err) {
        if (cancelled) return;
        const locked = err instanceof ApiError && err.status === 403;
        setLoaded({
          status: "error",
          message: locked
            ? "This test is for Premium and Lifetime members."
            : "Couldn't load this test. Connect to the internet once to save it on your phone.",
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loaded.status === "loading") return <p className="px-4 py-8 text-sm text-muted-foreground">Loading...</p>;
  if (loaded.status === "error") {
    return (
      <div className="px-4 py-8">
        <p role="alert" className="text-sm text-danger">
          {loaded.message}
        </p>
        <button type="button" onClick={() => navigate({ name: "home" })} className={buttonClass("secondary", "md", "mt-3")}>
          Back to tests
        </button>
      </div>
    );
  }
  return <TestTakingClient key={id} test={loaded.test} initialProgress={loaded.progress} />;
}
