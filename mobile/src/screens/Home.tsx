import { useCallback, useEffect, useState } from "react";
import { ArrowRight, ChevronRight, Lock } from "lucide-react";
import { GoogleIcon } from "@/components/google-icon";
import { buttonClass } from "@/lib/ui";
import { sameIndexSet } from "@/lib/utils";
import { api } from "../api";
import { freeTest } from "../free-test";
import { getLocalProgress, type LocalProgress } from "../local-progress";
import { navigate } from "../navigation";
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

function SignInButton() {
  const { signIn } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          setError(await signIn());
          setBusy(false);
        }}
        className={buttonClass("secondary", "lg", "w-full")}
      >
        <GoogleIcon />
        {busy ? "Signing in..." : "Sign in with Google"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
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
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    api<{ tests: TestSummary[] }>("/api/mobile/tests")
      .then((r) => setTests(r.tests))
      .catch(() => setFailed(true));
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
                  t.locked
                    ? setNotice(`Mock Test ${t.id} is for Premium and Lifetime members.`)
                    : navigate({ name: "test", id: t.id })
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
