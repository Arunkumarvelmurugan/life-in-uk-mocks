import { useCallback, useEffect, useState } from "react";
import { ArrowRight, ChevronRight, Lock } from "lucide-react";
import { buttonClass } from "@/lib/ui";
import { sameIndexSet } from "@/lib/utils";
import { api } from "../api";
import { SignInButton } from "../components/SignInButton";
import { freeTest } from "../free-test";
import { getLocalProgress, type LocalProgress } from "../local-progress";
import { navigate } from "../navigation";
import { purchasesAvailable } from "../purchases";
import {
  dropSavedTest,
  downloadTest,
  flushQueue,
  getSavedList,
  isTestSaved,
  saveList,
  snapshotProgress,
  withPendingProgress,
} from "../offline";
import { useSession } from "../session";

interface TestSummary {
  id: number;
  title: string;
  questionCount: number;
  locked: boolean;
  answered: number;
  score: number | null;
}

const hero = (
  <section className="band px-4 pb-10 pt-6">
    <p className="text-sm font-medium text-muted-foreground">Life in the UK Test practice</p>
    <h1 className="mt-2 text-5xl font-normal leading-tight tracking-tight">
      Know Britain.
      <br />
      Pass the test.
    </h1>
  </section>
);

export function Home() {
  const { state } = useSession();
  if (state.status === "loading") return hero;
  return (
    <>
      {hero}
      {state.status === "signedIn" ? <SignedInTests /> : <SignedOutHome />}
      <p className="px-4 pb-8 text-xs leading-relaxed text-muted-foreground">
        An independent study aid. Not affiliated with or endorsed by the UK government.
      </p>
    </>
  );
}

function SignedOutHome() {
  const [progress, setProgress] = useState<LocalProgress | null | undefined>(undefined);
  useEffect(() => {
    getLocalProgress(freeTest.id).then(setProgress);
  }, []);
  if (progress === undefined) return null;

  const total = freeTest.questions.length;
  const answers = progress?.answers ?? {};
  const answered = Object.keys(answers).length;
  const finished = answered === total;
  const score = freeTest.questions.filter((q, i) => answers[i] && sameIndexSet(answers[i], q.correctIndexes)).length;

  return (
    <div className="space-y-3 px-4 py-8">
      <TestCard
        title={`Mock Test ${freeTest.id}`}
        status={finished ? `Your score: ${score} / ${total}` : answered > 0 ? `${answered} of ${total} answered` : `${total} questions, with explanations`}
        answered={answered}
        total={total}
        action={finished ? "See results" : answered > 0 ? "Continue" : "Start test"}
        onOpen={() => navigate({ name: "test", id: freeTest.id })}
      />
      <div className="rounded-card border border-card-border p-5">
        <h2 className="text-lg font-normal">Mock Tests 2 to 17</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Premium and Lifetime members unlock every test. Sign in to use your membership.
        </p>
        <div className="mt-4">
          <SignInButton />
        </div>
      </div>
    </div>
  );
}

function TestCard({
  title,
  status,
  answered,
  total,
  action,
  onOpen,
}: {
  title: string;
  status: string;
  answered: number;
  total: number;
  action: string;
  onOpen: () => void;
}) {
  return (
    <div className="rounded-card border border-card-border bg-card p-5">
      <h2 className="text-2xl font-normal">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{status}</p>
      <div
        className="mt-4 h-1 overflow-hidden bg-card-border"
        role="progressbar"
        aria-label="Questions answered"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={answered}
      >
        <div className="h-full bg-primary" style={{ width: `${(answered / total) * 100}%` }} />
      </div>
      <button type="button" onClick={onOpen} className={buttonClass("primary", "lg", "mt-5 w-full")}>
        {action}
        <ArrowRight size={16} />
      </button>
    </div>
  );
}

function SignedInTests() {
  const [tests, setTests] = useState<TestSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [offline, setOffline] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    (async () => {
      await flushQueue();
      try {
        const { tests: fresh } = await api<{ tests: TestSummary[] }>("/api/mobile/tests");
        saveList(fresh);
        // A saved copy of a test the member no longer has access to is removed.
        fresh.filter((t) => t.locked).forEach((t) => dropSavedTest(t.id));
        setOffline(false);
        setTests(await withPendingProgress(fresh));
        void snapshotProgress(fresh);
      } catch {
        const saved = getSavedList<TestSummary[]>();
        if (!saved) return setFailed(true);
        setOffline(true);
        setTests(await withPendingProgress(saved));
      }
    })();
  }, []);
  useEffect(load, [load]);

  if (failed) {
    return (
      <div className="px-4 py-8">
        <p role="alert" className="text-sm text-danger">
          Couldn&apos;t load your tests. Check your connection.
        </p>
        <button type="button" onClick={load} className={buttonClass("secondary", "md", "mt-3")}>
          Try again
        </button>
      </div>
    );
  }
  if (!tests) return <p className="px-4 py-8 text-sm text-muted-foreground">Loading your tests...</p>;

  return (
    <div className="px-4 py-6">
      <h2 className="border-b-2 border-foreground pb-3 text-2xl font-normal">Mock tests</h2>
      {offline && (
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          You&apos;re offline. Showing your saved tests.
        </p>
      )}
      {purchasesAvailable() && tests.some((t) => t.locked) && (
        <button type="button" onClick={() => navigate({ name: "upgrade" })} className={buttonClass("primary", "md", "mt-4 w-full")}>
          Unlock all {tests.length} tests
        </button>
      )}
      <SaveAll tests={tests} offline={offline} />
      <ul>
        {tests.map((t) => {
          const finished = t.answered === t.questionCount;
          const status = t.locked
            ? "Premium"
            : finished
              ? `Score ${t.score ?? 0} / ${t.questionCount}`
              : t.answered > 0
                ? `${t.answered} of ${t.questionCount} answered`
                : `${t.questionCount} questions`;
          return (
            <li key={t.id} className="border-b border-card-border">
              <button
                type="button"
                onClick={() =>
                  !t.locked
                    ? navigate({ name: "test", id: t.id })
                    : purchasesAvailable()
                      ? navigate({ name: "upgrade" })
                      : setNotice(`Mock Test ${t.id} is for Premium and Lifetime members.`)
                }
                className="flex min-h-16 w-full cursor-pointer items-center gap-3 py-3 text-left"
              >
                <span className="flex-1">
                  <span className={`block font-medium ${t.locked ? "text-muted-foreground" : ""}`}>Mock Test {t.id}</span>
                  <span className="block text-sm text-muted-foreground">{status}</span>
                </span>
                {t.locked ? (
                  <Lock size={18} className="shrink-0 text-muted-foreground" aria-label="Locked" />
                ) : (
                  <ChevronRight size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {notice && (
        <p role="status" className="mt-4 rounded-card border border-card-border bg-muted p-4 text-sm">
          {notice}
        </p>
      )}
    </div>
  );
}

/** One tap to save every test the member can open, so they all work without a connection. */
function SaveAll({ tests, offline }: { tests: TestSummary[]; offline: boolean }) {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [, refresh] = useState(0);

  const missing = tests.filter((t) => !t.locked && !isTestSaved(t.id));
  if (progress === null && missing.length === 0) {
    return <p className="py-3 text-sm text-muted-foreground">All your tests are saved on this phone.</p>;
  }

  async function saveAll() {
    setFailed(false);
    const total = missing.length;
    setProgress({ done: 0, total });
    for (const [done, test] of missing.entries()) {
      try {
        await downloadTest(test.id);
      } catch {
        setFailed(true);
        break;
      }
      setProgress({ done: done + 1, total });
    }
    setProgress(null);
    refresh((n) => n + 1);
  }

  return (
    <div className="py-3">
      <button
        type="button"
        disabled={offline || progress !== null}
        onClick={saveAll}
        className={buttonClass("secondary", "md", "w-full")}
      >
        {progress ? `Saving ${progress.done} of ${progress.total}...` : "Save all tests for offline use"}
      </button>
      {failed && (
        <p role="alert" className="mt-2 text-sm text-danger">
          Couldn&apos;t save every test. Check your connection and try again.
        </p>
      )}
    </div>
  );
}
