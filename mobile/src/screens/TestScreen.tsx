import { useEffect, useState } from "react";
import { TestTakingClient } from "@/app/mock-tests/[testId]/test-taking-client";
import type { MockTest } from "@/lib/tests";
import { buttonClass } from "@/lib/ui";
import { ApiError, api } from "../api";
import { freeTest } from "../free-test";
import { navigate } from "../navigation";
import { getProgressForTest, type TestProgressRow } from "../shims/progress-actions";

type Loaded =
  | { status: "loading" }
  | { status: "ready"; test: MockTest; progress: TestProgressRow | null }
  | { status: "error"; message: string };

export function TestScreen({ id }: { id: number }) {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Mock Test 1 is inside the app; the others come from the server.
        const [test, progress] = await Promise.all([
          id === freeTest.id ? Promise.resolve(freeTest) : api<MockTest>(`/api/mobile/tests/${id}`),
          getProgressForTest(id),
        ]);
        if (!cancelled) setLoaded({ status: "ready", test, progress });
      } catch (err) {
        if (cancelled) return;
        const locked = err instanceof ApiError && err.status === 403;
        setLoaded({
          status: "error",
          message: locked
            ? "This test is for Premium and Lifetime members."
            : "Couldn't load this test. Check your connection and try again.",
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
