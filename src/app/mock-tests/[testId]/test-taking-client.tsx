"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, animate, motion, useReducedMotion } from "motion/react";
import {
  Check,
  X,
  RotateCcw,
  ArrowRight,
  ArrowLeft,
  LogOut,
  AlertCircle,
} from "lucide-react";
import type { MockTest } from "@/lib/tests";
import { submitAnswer, resetTestProgress, type TestProgressRow } from "@/lib/progress-actions";
import { cn, sameIndexSet } from "@/lib/utils";
import { renderInlineMarkdown } from "@/lib/inline-markdown";
import { AppContainer } from "@/components/app-container";
import { buttonClass } from "@/lib/ui";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const OPTION_LABELS = ["A", "B", "C", "D"];

// Questions slide in from the side you're moving towards.
const slide = {
  enter: (direction: number) => ({ opacity: 0, x: 24 * direction }),
  center: { opacity: 1, x: 0 },
  // No clicks on the question that is on its way out.
  exit: (direction: number) => ({ opacity: 0, x: -24 * direction, pointerEvents: "none" as const }),
};

export function TestTakingClient({
  test,
  initialProgress,
}: {
  test: MockTest;
  initialProgress: TestProgressRow | null;
}) {
  const [answers, setAnswers] = useState<Record<number, number[]>>(
    initialProgress?.answers ?? {}
  );
  const [currentIndex, setCurrentIndex] = useState(() => {
    const initialAnswers = initialProgress?.answers ?? {};
    const firstUnanswered = test.questions.findIndex((_, i) => initialAnswers[i] === undefined);
    return firstUnanswered === -1 ? test.questions.length - 1 : firstUnanswered;
  });
  // Picks for the current question that haven't been submitted yet - only
  // used for "choose N" questions, which need a Submit step since a single
  // click can't mean "lock in my answer" the way it does for single-select.
  // Keyed by question index so navigating to a different question naturally
  // starts with an empty selection, with no effect needed to reset it.
  const [pendingPicksState, setPendingPicksState] = useState<{
    index: number;
    picks: number[];
  }>({ index: -1, picks: [] });
  const pendingPicks = pendingPicksState.index === currentIndex ? pendingPicksState.picks : [];
  // True once the user has explicitly asked to see their results - not just
  // whenever the last question happens to get answered. Without this gate,
  // answering question 24 would immediately swap the whole screen to the
  // results panel, so the user never gets to see feedback for that last
  // question. Defaults to true only if the test was already fully answered
  // on a previous visit (so returning to a finished test shows the score
  // right away, as expected).
  const [wantsResults, setWantsResults] = useState(() => {
    const initialAnswers = initialProgress?.answers ?? {};
    return Object.keys(initialAnswers).length === test.questions.length;
  });
  const [error, setError] = useState<string | null>(null);
  const [direction, setDirection] = useState(1);
  const questionCardRef = useRef<HTMLDivElement>(null);
  const isFirstRender = useRef(true);

  // Jumping to a new question shouldn't leave the user scrolled down at
  // wherever the previous question's tip panels happened to end - scroll
  // the question card back into view so the new question is visible
  // without a manual scroll. Skipped on mount so the initial page load
  // doesn't get an unwanted scroll animation.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    questionCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [currentIndex]);
  const [isPending, startTransition] = useTransition();

  const question = test.questions[currentIndex];
  const requiredPicks = question.correctIndexes.length;
  const isMultiSelect = requiredPicks > 1;
  const answeredIndexes = answers[currentIndex];
  const isAnswered = answeredIndexes !== undefined;
  const answeredCount = Object.keys(answers).length;
  const isLastQuestion = currentIndex === test.questions.length - 1;
  const allAnswered = answeredCount === test.questions.length;
  const showResults = wantsResults && allAnswered;

  function commitAnswer(selected: number[]) {
    setError(null);

    // Show feedback immediately - the correct answer is already in the
    // client bundle (that's how instant feedback works at all), so there's
    // no reason to wait on a network round-trip just to *display* it.
    // Persisting to the database happens in the background; on failure we
    // roll back to let the user retry.
    const previousAnswers = answers;
    setAnswers((prev) => ({ ...prev, [currentIndex]: selected }));

    startTransition(async () => {
      try {
        const result = await submitAnswer(test.id, currentIndex, selected);
        setAnswers(result.answers);
      } catch {
        setAnswers(previousAnswers);
        setError("Couldn't save your answer - please try again.");
      }
    });
  }

  function toggleOption(optionIndex: number) {
    if (isAnswered || isPending) return;

    if (!isMultiSelect) {
      commitAnswer([optionIndex]);
      return;
    }

    setPendingPicksState((prev) => {
      const picks = prev.index === currentIndex ? prev.picks : [];
      const next = picks.includes(optionIndex)
        ? picks.filter((i) => i !== optionIndex)
        : picks.length < requiredPicks
          ? [...picks, optionIndex]
          : picks;
      return { index: currentIndex, picks: next };
    });
  }

  function submitPendingPicks() {
    if (pendingPicks.length !== requiredPicks || isPending) return;
    commitAnswer(pendingPicks);
  }

  function goNext() {
    if (currentIndex < test.questions.length - 1) {
      setDirection(1);
      setCurrentIndex(currentIndex + 1);
    }
  }

  function goPrevious() {
    if (currentIndex > 0) {
      setDirection(-1);
      setCurrentIndex(currentIndex - 1);
    }
  }

  const wrongIndexes = test.questions
    .map((_, i) => i)
    .filter((i) => answers[i] && !sameIndexSet(answers[i], test.questions[i].correctIndexes));

  // Opens one question, leaving the results screen if it is showing.
  function openQuestion(index: number) {
    setDirection(index >= currentIndex ? 1 : -1);
    setWantsResults(false);
    setCurrentIndex(index);
    // From the results screen the question card isn't mounted yet.
    requestAnimationFrame(() =>
      questionCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
  }

  function resetTest() {
    setError(null);

    startTransition(async () => {
      try {
        await resetTestProgress(test.id);
        setAnswers({});
        setPendingPicksState({ index: -1, picks: [] });
        setWantsResults(false);
        setCurrentIndex(0);
      } catch {
        setError("Couldn't reset progress - please try again.");
      }
    });
  }

  const score = test.questions.reduce(
    (acc, q, i) => acc + (answers[i] && sameIndexSet(answers[i], q.correctIndexes) ? 1 : 0),
    0
  );

  const quietButton =
    "flex min-h-11 cursor-pointer items-center gap-1.5 rounded-btn px-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground disabled:cursor-default disabled:opacity-50";

  return (
    <MotionConfig reducedMotion="user">
    <AppContainer className="py-8 sm:py-12">
      {/* One reading column - questions are easier to scan when they don't
          stretch across a wide screen. */}
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-normal">Mock Test {test.id}</h1>
          <div className="flex items-center gap-2">
            {allAnswered && !showResults && (
              <button type="button" onClick={() => setWantsResults(true)} className={quietButton}>
                Back to results
              </button>
            )}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button type="button" disabled={isPending || answeredCount === 0} className={quietButton}>
                  <RotateCcw size={14} />
                  Reset
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent className="rounded-panel">
                <AlertDialogHeader>
                  <AlertDialogTitle className="font-serif text-2xl font-normal">
                    Reset this test?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    Your {answeredCount} saved answers for Mock Test {test.id}{" "}
                    will be cleared. This
                    can&apos;t be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep my answers</AlertDialogCancel>
                  <AlertDialogAction onClick={resetTest}>Reset test</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            <Link href="/mock-tests" className={quietButton}>
              <LogOut size={14} />
              Exit
            </Link>
          </div>
        </div>

        {showResults ? (
          <>
            <ResultsPanel
              score={score}
              total={test.questions.length}
              wrongCount={wrongIndexes.length}
              onRetake={resetTest}
              onReview={() => openQuestion(wrongIndexes[0] ?? 0)}
            />
            {wrongIndexes.length > 0 && (
              <MissedQuestions test={test} indexes={wrongIndexes} onOpen={openQuestion} />
            )}
            {test.whatYouLearned && test.whatYouLearned.length > 0 && (
              <WhatYouLearnedPanel facts={test.whatYouLearned} />
            )}
          </>
        ) : (
          <>
            <div className="mt-4 flex items-center gap-4">
              <div
                className="h-1 flex-1 overflow-hidden bg-card-border"
                role="progressbar"
                aria-label="Questions answered"
                aria-valuemin={0}
                aria-valuemax={test.questions.length}
                aria-valuenow={answeredCount}
              >
                <div
                  className="h-full bg-primary transition-[width] duration-500 ease-out"
                  style={{ width: `${(answeredCount / test.questions.length) * 100}%` }}
                />
              </div>
              <span className="text-sm tabular-nums text-muted-foreground">
                {answeredCount} / {test.questions.length} answered
              </span>
            </div>

            <div ref={questionCardRef} className="mt-10 scroll-mt-24 overflow-x-clip">
            <AnimatePresence mode="wait" initial={false} custom={direction}>
            <motion.div
              key={currentIndex}
              custom={direction}
              variants={slide}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              <p className="text-sm font-medium text-muted-foreground">
                Question {currentIndex + 1} of {test.questions.length}
                {isMultiSelect && !isAnswered && ` - choose ${requiredPicks} answers`}
              </p>
              <h2 className="mt-3 text-3xl font-normal leading-snug sm:text-4xl">
                {question.question}
              </h2>

              <div className="mt-8 flex flex-col gap-3">
                {question.options.map((option, idx) => {
                  const isCorrectOption = question.correctIndexes.includes(idx);
                  const isSelected = isAnswered
                    ? answeredIndexes!.includes(idx)
                    : pendingPicks.includes(idx);

                  let rowClasses =
                    "border-card-border bg-card hover:border-primary enabled:active:bg-muted cursor-pointer";
                  let badgeClasses = "bg-muted text-muted-foreground";
                  let note: React.ReactNode = null;

                  if (isAnswered) {
                    if (isCorrectOption) {
                      rowClasses = "border-success bg-success-bg";
                      badgeClasses = "bg-success text-white";
                      note = (
                        <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-success">
                          <Check size={16} />
                          Correct
                        </span>
                      );
                    } else if (isSelected) {
                      rowClasses = "border-danger bg-danger-bg";
                      badgeClasses = "bg-danger text-white";
                      note = (
                        <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-danger">
                          <X size={16} />
                          Your answer
                        </span>
                      );
                    } else {
                      rowClasses = "border-card-border bg-card text-muted-foreground";
                    }
                  } else if (isSelected) {
                    rowClasses = "border-primary bg-muted";
                    badgeClasses = "bg-primary text-primary-foreground";
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleOption(idx)}
                      disabled={isAnswered || isPending}
                      aria-pressed={isSelected}
                      className={cn(
                        "flex min-h-16 w-full items-center gap-4 rounded-card border px-4 py-3 text-left text-base transition-colors disabled:cursor-default sm:px-5",
                        rowClasses
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-btn text-sm font-semibold transition-colors",
                          badgeClasses
                        )}
                      >
                        {OPTION_LABELS[idx]}
                      </span>
                      <span className="flex-1">{option}</span>
                      {note}
                    </button>
                  );
                })}
              </div>

              <div aria-live="polite">
                {isAnswered && (
                  <div className="mt-8 border-t-2 border-foreground motion-safe:animate-rise">
                    <Note title="Explanation">
                      <p>{question.explanation}</p>
                    </Note>
                    {question.memoryTip && (
                      <Note title="Memory Tip">
                        <p className="whitespace-pre-line">{question.memoryTip}</p>
                      </Note>
                    )}
                    {question.quickMemoryRule && (
                      <Note title="Quick Memory Rule">
                        <QuickMemoryRuleContent text={question.quickMemoryRule} />
                      </Note>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
            </AnimatePresence>
            </div>

            {error && <ErrorMessage text={error} />}

            {/* Sticks to the bottom so Next is reachable after long explanations. */}
            <div className="sticky bottom-0 z-10 mt-6 flex items-center justify-between gap-3 border-t border-card-border bg-background py-4">
              <button
                type="button"
                onClick={goPrevious}
                disabled={currentIndex === 0}
                className={buttonClass("secondary", "lg")}
              >
                <ArrowLeft size={16} />
                Previous
              </button>

              {!isAnswered && isMultiSelect ? (
                <button
                  type="button"
                  onClick={submitPendingPicks}
                  disabled={pendingPicks.length !== requiredPicks || isPending}
                  className={buttonClass("primary", "lg")}
                >
                  Submit answer
                </button>
              ) : !isAnswered ? null : isLastQuestion && !allAnswered ? (
                <button
                  type="button"
                  onClick={() => {
                    const firstUnanswered = test.questions.findIndex(
                      (_, i) => answers[i] === undefined
                    );
                    if (firstUnanswered !== -1) setCurrentIndex(firstUnanswered);
                  }}
                  className={buttonClass("primary", "lg")}
                >
                  Answer remaining
                  <ArrowRight size={16} />
                </button>
              ) : isLastQuestion ? (
                <button
                  type="button"
                  onClick={(event) => {
                    // In the mobile app <main> is the scrolling area; start the
                    // results at the top. Does nothing on the website.
                    event.currentTarget.closest("main")?.scrollTo({ top: 0 });
                    setWantsResults(true);
                  }}
                  className={buttonClass("primary", "lg")}
                >
                  See results
                  <ArrowRight size={16} />
                </button>
              ) : (
                <button type="button" onClick={goNext} className={buttonClass("primary", "lg")}>
                  Next
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          </>
        )}

        {showResults && error && <ErrorMessage text={error} />}

        <QuestionGrid
          total={test.questions.length}
          currentIndex={showResults ? -1 : currentIndex}
          answers={answers}
          correctIndexes={test.questions.map((q) => q.correctIndexes)}
          onJump={openQuestion}
        />
      </div>
    </AppContainer>
    </MotionConfig>
  );
}

/** Counts up to the score once. Screen readers just get the final number. */
function CountUp({ value }: { value: number }) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const controls = animate(0, value, {
      duration: 0.9,
      ease: "easeOut",
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [value, reduceMotion]);

  return (
    <>
      <span aria-hidden="true">{reduceMotion ? value : shown}</span>
      <span className="sr-only">{value}</span>
    </>
  );
}

function ErrorMessage({ text }: { text: string }) {
  return (
    <div
      role="alert"
      className="mt-4 flex items-center gap-2 rounded-btn border border-danger-border bg-danger-bg px-4 py-2.5 text-sm text-danger"
    >
      <AlertCircle size={16} className="shrink-0" />
      {text}
    </div>
  );
}

function Note({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-card-border py-5 last:border-b-0">
      <h3 className="text-sm font-bold">{title}</h3>
      <div className="mt-1.5 leading-relaxed text-foreground/80">{children}</div>
    </div>
  );
}

function MissedQuestions({
  test,
  indexes,
  onOpen,
}: {
  test: MockTest;
  indexes: number[];
  onOpen: (i: number) => void;
}) {
  return (
    <section className="mt-12">
      <h2 className="border-b-2 border-foreground pb-3 text-2xl font-normal">
        Questions to revisit
      </h2>
      <ul>
        {indexes.map((i) => {
          const q = test.questions[i];
          return (
            <li key={i} className="border-b border-card-border">
              <button
                type="button"
                onClick={() => onOpen(i)}
                className="group flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left"
              >
                <span>
                  <span className="block font-medium group-hover:underline">{q.question}</span>
                  <span className="mt-1 block text-sm text-success">
                    {q.correctIndexes.map((c) => q.options[c]).join(", ")}
                  </span>
                </span>
                <ArrowRight size={16} className="shrink-0 text-muted-foreground" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function WhatYouLearnedPanel({ facts }: { facts: string[] }) {
  return (
    <section className="mt-12">
      <h2 className="border-b-2 border-foreground pb-3 text-2xl font-normal">What you learned</h2>
      <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
        {facts.map((fact, i) => (
          <li key={i} className="border-b border-card-border py-3 text-sm leading-relaxed">
            {renderInlineMarkdown(fact)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ResultsPanel({
  score,
  total,
  wrongCount,
  onRetake,
  onReview,
}: {
  score: number;
  total: number;
  wrongCount: number;
  onRetake: () => void;
  onReview: () => void;
}) {
  const passMark = Math.ceil(total * 0.75);
  const passed = score >= passMark;
  return (
    <div className="band mt-6 rounded-panel px-6 py-12 text-center motion-safe:animate-rise">
      <p className="text-sm font-medium text-muted-foreground">Test complete</p>
      <p className="mt-3 font-serif text-8xl leading-none tabular-nums">
        <CountUp value={score} />
        <span className="text-4xl text-muted-foreground"> / {total}</span>
      </p>
      <h2 className="mt-5 text-3xl font-normal">{passed ? "You passed" : "Not quite yet"}</h2>
      <p className="mt-2 text-muted-foreground">
        {passed
          ? `The pass mark is ${passMark} out of ${total}.`
          : `You need ${passMark - score} more to reach the pass mark of ${passMark}.`}
      </p>

      {/* Score bar with a tick at the 75% pass mark */}
      <div className="relative mx-auto mt-8 h-2 max-w-sm bg-muted" aria-hidden="true">
        <div
          className={cn("h-full origin-left motion-safe:animate-grow", passed ? "bg-success" : "bg-brand")}
          style={{ width: `${(score / total) * 100}%` }}
        />
        <span className="absolute -top-1 left-3/4 h-4 w-0.5 bg-foreground" />
      </div>

      <div className="mt-9 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={onReview} className={buttonClass("secondary", "lg")}>
          {wrongCount > 0 ? "Review mistakes" : "Review answers"}
        </button>
        <button type="button" onClick={onRetake} className={buttonClass("secondary", "lg")}>
          Retake test
        </button>
        <Link href="/mock-tests" className={buttonClass("primary", "lg")}>
          Back to tests
        </Link>
      </div>
    </div>
  );
}

// Renders a Quick Memory Rule as a row of compact inline facts rather than a
// stacked paragraph - a blank line in the source separates the fact list
// from an optional closing sentence, which still renders as its own line.
const ARROW_ONLY = /^[↓→⬇➡]+$/;

function QuickMemoryRuleContent({ text }: { text: string }) {
  const [factBlock, ...rest] = text.split("\n\n");
  const closingSentence = rest.join("\n\n");
  const facts = factBlock.split("\n").filter(Boolean);
  // Some rules are a top-to-bottom sequence ("A" / "↓" / "B") rather than a
  // list of independent "X → Y" facts. Laying those out as horizontal chips
  // strands the standalone arrows in the middle of a row with big gaps
  // either side, so render that style as a vertical stack instead.
  const isFlow = facts.some((f) => ARROW_ONLY.test(f.trim()));

  return (
    <div>
      {isFlow ? (
        <div className="flex flex-col items-start gap-0.5">
          {facts.map((fact, i) => (
            <span key={i}>{fact}</span>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap gap-x-5 gap-y-1.5">
          {facts.map((fact, i) => (
            <span key={i} className="whitespace-nowrap">
              {fact}
            </span>
          ))}
        </div>
      )}
      {closingSentence && <p className="mt-2 whitespace-pre-line">{closingSentence}</p>}
    </div>
  );
}

function QuestionGrid({
  total,
  currentIndex,
  answers,
  correctIndexes,
  onJump,
}: {
  total: number;
  currentIndex: number;
  answers: Record<number, number[]>;
  correctIndexes: number[][];
  onJump: (i: number) => void;
}) {
  const answered = Object.entries(answers);
  const correct = answered.filter(([i, a]) => sameIndexSet(a, correctIndexes[Number(i)])).length;

  return (
    <nav aria-label="All questions" className="mt-12 border-t border-card-border pt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-normal">All questions</h2>
        <p className="text-sm tabular-nums text-muted-foreground">
          {correct} correct, {answered.length - correct} wrong
        </p>
      </div>
      <div className="mt-4 grid grid-cols-6 gap-2 sm:grid-cols-12">
        {Array.from({ length: total }, (_, i) => {
          const answer = answers[i];
          const isAnswered = answer !== undefined;
          const isCorrect = isAnswered && sameIndexSet(answer, correctIndexes[i]);
          const isCurrent = i === currentIndex;
          const state = !isAnswered ? "not answered" : isCorrect ? "correct" : "wrong";

          return (
            <button
              key={i}
              type="button"
              onClick={() => onJump(i)}
              aria-label={`Question ${i + 1}, ${state}`}
              aria-current={isCurrent ? "true" : undefined}
              className={cn(
                "flex h-11 cursor-pointer items-center justify-center rounded-btn border text-sm font-medium tabular-nums transition-colors",
                !isAnswered && "border-card-border text-muted-foreground hover:border-primary",
                isAnswered && isCorrect && "border-success-border bg-success-bg text-success",
                // Wrong answers are also underlined, so colour isn't the only cue.
                isAnswered && !isCorrect && "border-danger-border bg-danger-bg text-danger underline",
                isCurrent && "ring-2 ring-primary"
              )}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
