import Link from "next/link";
import {
  ShieldCheck,
  CheckCircle2,
  BarChart3,
  Lock,
  Zap,
  ArrowRight,
  Calendar,
  Target,
  Sparkles,
  Award,
  Lightbulb,
  Trophy,
  Settings,
  AlertTriangle,
  Crown,
} from "lucide-react";
import { TOTAL_TESTS, QUESTIONS_PER_TEST, FREE_TEST_ID } from "@/lib/tests";
import { auth } from "@/auth";
import { signInWithGoogle } from "@/lib/auth-actions";
import { getUserAccess, getUserDisplayName } from "@/lib/supabase-users";
import { createPremiumCheckoutSession, createLifetimeCheckoutSession } from "@/lib/checkout-actions";
import { createBillingPortalSession } from "@/lib/billing-portal-actions";
import { getPaymentHistory } from "@/lib/payments-actions";
import { GoogleIcon } from "@/components/google-icon";
import { getAllProgress } from "@/lib/progress-actions";
import { ProgressBar } from "@/components/progress-bar";
import { CleanSearchParams } from "@/components/clean-search-params";
import { DemoQuestionCard } from "@/components/demo-question-card";
import { MarketingContainer } from "@/components/marketing-container";
import { buttonClass, cardClass } from "@/lib/ui";
import { cn } from "@/lib/utils";
import {
  isLaunchOfferActive,
  REGULAR_PRICE_PREMIUM_GBP,
  REGULAR_PRICE_LIFETIME_GBP,
  LAUNCH_PRICE_PREMIUM_GBP,
  LAUNCH_PRICE_LIFETIME_GBP,
} from "@/lib/pricing";

const guaranteeConditions = [
  "Have Lifetime Access (the Pass Guarantee isn't included with Premium).",
  `Complete all ${TOTAL_TESTS} mock tests.`,
  "Achieve a score of 75% or higher on each mock test.",
  "Take your official Life in the UK Test within 60 days of completing the mock tests.",
];

const eligibilityRules = [
  "The email address used to register your learning account must be the same as the email address on your official Life in the UK Test result.",
  "The name on your learning account must exactly match the name on your official test result.",
];

function formatGbp(amount: number) {
  return `£${amount.toFixed(2)}`;
}

function getPlans(launchOfferActive: boolean) {
  return [
  {
    id: "free" as const,
    name: "Free",
    price: "£0",
    originalPrice: null,
    period: "",
    description: "Try the format before you commit.",
    features: ["Test 1 unlocked", "Instant feedback", "Full explanations"],
    cta: "Start free test",
  },
  {
    id: "premium" as const,
    name: "Premium",
    price: formatGbp(launchOfferActive ? LAUNCH_PRICE_PREMIUM_GBP : REGULAR_PRICE_PREMIUM_GBP),
    originalPrice: launchOfferActive ? formatGbp(REGULAR_PRICE_PREMIUM_GBP) : null,
    period: "for 30 days",
    description: "Full access, renews automatically.",
    features: [
      `All ${TOTAL_TESTS} mock tests`,
      "Progress tracking across every test",
      "Unlimited retakes",
      "Auto-renews every 30 days - cancel anytime",
    ],
    cta: "Get Premium",
  },
  {
    id: "lifetime" as const,
    name: "Lifetime Access",
    price: formatGbp(launchOfferActive ? LAUNCH_PRICE_LIFETIME_GBP : REGULAR_PRICE_LIFETIME_GBP),
    originalPrice: launchOfferActive ? formatGbp(REGULAR_PRICE_LIFETIME_GBP) : null,
    period: "one-time",
    description: "Pay once, keep access forever.",
    features: [
      `All ${TOTAL_TESTS} mock tests`,
      "Progress tracking across every test",
      "Unlimited retakes",
      "Pass guarantee - money back if you fail",
    ],
    cta: "Get Lifetime Access",
  },
  ];
}

function formatPurchaseDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(
    new Date(iso)
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ signin?: string; upgrade?: string; checkout_failed?: string }>;
}) {
  const { signin, upgrade, checkout_failed } = await searchParams;
  const session = await auth();
  const isSignedIn = !!session?.user;
  const access = isSignedIn ? await getUserAccess(session.user.id) : null;
  const hasFullAccess = access?.hasAccess ?? false;
  const freeTestHref = isSignedIn ? "/mock-tests" : `/mock-tests/${FREE_TEST_ID}`;
  const heroCtaLabel = hasFullAccess ? "Go to Mock Tests" : "Start practicing free";
  const launchOfferActive = isLaunchOfferActive();
  const plans = getPlans(launchOfferActive);
  const currentPremiumPrice = launchOfferActive ? LAUNCH_PRICE_PREMIUM_GBP : REGULAR_PRICE_PREMIUM_GBP;
  const currentLifetimePrice = launchOfferActive ? LAUNCH_PRICE_LIFETIME_GBP : REGULAR_PRICE_LIFETIME_GBP;

  let membership: {
    plan: "premium" | "lifetime";
    displayName: string | null;
    purchasedAt: string | null;
    passedTests: number;
    nextTestId: number | null;
    premiumCurrentPeriodEnd: string | null;
    premiumCancelAtPeriodEnd: boolean;
  } | null = null;

  if (hasFullAccess && access && (access.plan === "premium" || access.plan === "lifetime") && session?.user) {
    const [displayName, payments, allProgress] = await Promise.all([
      getUserDisplayName(session.user.id),
      getPaymentHistory(),
      getAllProgress(),
    ]);

    const PASS_THRESHOLD_SCORE = Math.ceil(QUESTIONS_PER_TEST * 0.75);
    const passedTests = Object.values(allProgress).filter(
      (p) => (p.score ?? 0) >= PASS_THRESHOLD_SCORE
    ).length;

    let nextTestId: number | null = null;
    for (let id = 1; id <= TOTAL_TESTS; id++) {
      const done = allProgress[id] ? Object.keys(allProgress[id].answers).length : 0;
      if (done < QUESTIONS_PER_TEST) {
        nextTestId = id;
        break;
      }
    }

    const purchasedAt = payments.length > 0 ? payments[payments.length - 1].createdAt : null;

    membership = {
      plan: access.plan,
      displayName,
      purchasedAt,
      passedTests,
      nextTestId,
      premiumCurrentPeriodEnd: access.premiumCurrentPeriodEnd,
      premiumCancelAtPeriodEnd: access.premiumCancelAtPeriodEnd,
    };
  }

  return (
    <div>
      {(signin === "required" || upgrade === "required" || checkout_failed === "1") && (
        <CleanSearchParams params={["signin", "upgrade", "checkout_failed"]} />
      )}
      {signin === "required" && !isSignedIn && (
        <div className="border-b border-primary/10 bg-primary/5 py-4">
          <MarketingContainer className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Lock size={18} />
              </span>
              <div>
                <p className="font-semibold">Sign in with Google</p>
                <p className="text-sm text-muted-foreground">
                  Unlock all features and get the best experience.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <CheckCircle2 size={16} />
                </span>
                <div>
                  <p className="text-sm font-medium">Save your progress</p>
                  <p className="text-xs text-muted-foreground">Pick up where you left off</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <BarChart3 size={16} />
                </span>
                <div>
                  <p className="text-sm font-medium">Track your scores</p>
                  <p className="text-xs text-muted-foreground">See how you improve</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Lock size={16} />
                </span>
                <div>
                  <p className="text-sm font-medium">Unlock all mock tests</p>
                  <p className="text-xs text-muted-foreground">Access all {TOTAL_TESTS} mock tests</p>
                </div>
              </div>
            </div>

            <form action={signInWithGoogle}>
              <button type="submit" className={buttonClass("primary", "md")}>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white">
                  <GoogleIcon />
                </span>
                Continue with Google
              </button>
            </form>
          </MarketingContainer>
        </div>
      )}
      {upgrade === "required" && !hasFullAccess && (
        <div className="flex items-center justify-center gap-2 bg-primary px-6 py-2.5 text-center text-sm font-medium text-primary-foreground">
          <Lock size={15} />
          Upgrade to unlock all {TOTAL_TESTS} mock tests.
        </div>
      )}
      {checkout_failed === "1" && (
        <div className="flex items-center justify-center gap-2 bg-warning px-6 py-2.5 text-center text-sm font-medium text-white">
          <AlertTriangle size={15} />
          We couldn&apos;t start checkout - please try again, or contact us if it keeps happening.
        </div>
      )}
      {/* Hero */}
      <section className="band">
        <MarketingContainer className="flex max-w-6xl flex-wrap items-end gap-x-14 gap-y-10 py-20 sm:py-28">
          <h1 className="min-w-0 flex-[1_1_32rem] font-normal">
            <span className="mb-6 block font-sans text-sm font-medium text-muted-foreground">
              Life in the UK Test practice
            </span>
            <span className="block text-5xl leading-none tracking-tight sm:text-7xl lg:text-[5.25rem]">
              Know Britain.
              <br />
              Pass the test.
            </span>
          </h1>
          <div className="flex min-w-0 flex-[1_1_20rem] flex-col items-start gap-6">
            <span className="h-1 w-14 bg-brand" aria-hidden="true" />
            <p className="text-lg text-muted-foreground">
              {TOTAL_TESTS} mock tests covering the official handbook, with an explanation and a
              way to remember every answer.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {isSignedIn ? (
                <Link href={freeTestHref} className={buttonClass("accent", "lg")}>
                  {heroCtaLabel}
                </Link>
              ) : (
                // The feature banner above already has its own "Continue with
                // Google" CTA when signin=required - a second identical button
                // right below it would be a duplicate, not reinforcement.
                signin !== "required" && (
                  <form action={signInWithGoogle}>
                    <button type="submit" className={buttonClass("accent", "lg")}>
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white">
                        <GoogleIcon />
                      </span>
                      Continue with Google
                    </button>
                  </form>
                )
              )}
              {!hasFullAccess && (
                <Link href="#pricing" className={buttonClass("secondary", "lg")}>
                  See pricing
                </Link>
              )}
            </div>
            {!hasFullAccess && (
              <p className="text-sm text-muted-foreground">
                Mock Test 1 is free. No card needed. Secure payments by Stripe.
              </p>
            )}
          </div>
        </MarketingContainer>
      </section>

      {/* Demo question - only for visitors who haven't bought Full Access yet */}
      {!hasFullAccess && (
        <section>
          <MarketingContainer className="grid max-w-6xl grid-cols-1 gap-12 py-24 lg:grid-cols-[1fr_1.6fr]">
            <div>
              <h2 className="text-4xl font-normal leading-tight">Facts that stay with you</h2>
              <p className="mt-4 text-muted-foreground">
                Answer a real exam-style question. Every one comes with an explanation, a Memory Tip
                and a Quick Memory Rule.
              </p>
              <Link
                href="/memory-tips"
                className="mt-6 inline-flex items-center gap-2 font-medium text-brand-text hover:underline"
              >
                Browse free Memory Tips
                <ArrowRight size={16} />
              </Link>
            </div>

            <div className="min-w-0">
              <DemoQuestionCard />
              <div className="mt-8 flex flex-col items-center gap-2">
                <Link href={freeTestHref} className={buttonClass("primary", "lg")}>
                  Start your first mock test
                  <ArrowRight size={16} />
                </Link>
                <p className="text-sm text-muted-foreground">
                  Paid plans from {formatGbp(currentPremiumPrice)}
                </p>
              </div>
            </div>
          </MarketingContainer>
        </section>
      )}

      {/* Pricing / Membership */}
      <section id="pricing" className="border-t border-card-border bg-muted">
        <MarketingContainer className="max-w-6xl py-24">
        {hasFullAccess && membership ? (
          <div className="relative overflow-hidden rounded-panel border border-primary/20 bg-primary/5 p-8 sm:p-10">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[auto_1fr]">
              <div className="mx-auto flex h-32 w-32 shrink-0 items-center justify-center rounded-full bg-primary/10 lg:mx-0">
                {membership.plan === "lifetime" ? (
                  <Trophy size={56} className="text-primary" />
                ) : (
                  <Zap size={56} className="text-primary" />
                )}
              </div>

              <div className="text-center lg:text-left">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-primary-foreground">
                  <CheckCircle2 size={14} />
                  {membership.plan === "lifetime" ? "Lifetime Member" : "Premium Member"}
                </span>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight">
                  Welcome back{membership.displayName ? `, ${membership.displayName.split(" ")[0]}` : ""}{" "}
                  👋
                </h2>
                <p className="mt-2 text-muted-foreground">
                  You have{" "}
                  <span className="font-semibold text-primary">
                    {membership.plan === "lifetime" ? "Lifetime Access" : "Premium Access"}
                  </span>{" "}
                  to all {TOTAL_TESTS} mock tests.
                </p>
                {membership.plan === "lifetime" && membership.purchasedAt && (
                  <p className="mt-2 flex items-center justify-center gap-1.5 text-sm text-muted-foreground lg:justify-start">
                    <Calendar size={14} />
                    Purchased {formatPurchaseDate(membership.purchasedAt)}
                  </p>
                )}
                {membership.plan === "premium" && (
                  <div className="mt-3 flex flex-col items-center gap-2 sm:flex-row sm:justify-center lg:justify-start">
                    {membership.premiumCurrentPeriodEnd && (
                      <p
                        className={
                          membership.premiumCancelAtPeriodEnd
                            ? "flex items-center gap-1.5 text-sm text-warning"
                            : "flex items-center gap-1.5 text-sm text-muted-foreground"
                        }
                      >
                        {membership.premiumCancelAtPeriodEnd ? (
                          <AlertTriangle size={14} />
                        ) : (
                          <Calendar size={14} />
                        )}
                        {membership.premiumCancelAtPeriodEnd
                          ? `Subscription canceled - you'll keep access until ${formatPurchaseDate(membership.premiumCurrentPeriodEnd)}`
                          : `Renews ${formatPurchaseDate(membership.premiumCurrentPeriodEnd)}`}
                      </p>
                    )}
                    <form action={createBillingPortalSession}>
                      <button type="submit" className={buttonClass("secondary", "sm")}>
                        <Settings size={14} />
                        Manage subscription
                      </button>
                    </form>
                  </div>
                )}

                <div className="mt-6 rounded-card bg-card p-4 text-left">
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-medium">Overall Progress</span>
                    <span className="text-muted-foreground">
                      {membership.passedTests}/{TOTAL_TESTS} tests
                    </span>
                  </div>
                  <ProgressBar value={membership.passedTests} max={TOTAL_TESTS} variant="success" />
                </div>

                {membership.nextTestId ? (
                  <div className="mt-4 flex flex-col items-center justify-between gap-4 rounded-card bg-primary/10 p-5 sm:flex-row">
                    <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-card text-primary">
                        <Target size={22} />
                      </span>
                      <div>
                        <p className="flex items-center justify-center gap-1 text-xs font-semibold uppercase tracking-wide text-primary sm:justify-start">
                          <Sparkles size={12} />
                          Next recommended test
                        </p>
                        <p className="text-lg font-semibold">Life in the UK Test {membership.nextTestId}</p>
                        <p className="text-sm text-muted-foreground">
                          {membership.nextTestId === FREE_TEST_ID
                            ? "Start where most learners begin."
                            : "Pick up where you left off."}
                        </p>
                      </div>
                    </div>
                    <Link
                      href={`/mock-tests/${membership.nextTestId}`}
                      className={buttonClass("primary", "lg", "shrink-0")}
                    >
                      Continue
                      <ArrowRight size={16} />
                    </Link>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-col items-center justify-between gap-4 rounded-card bg-primary/10 p-5 sm:flex-row">
                    <p className="text-sm font-medium text-success">
                      You&apos;ve completed all {TOTAL_TESTS} mock tests! 🎉
                    </p>
                    <Link href="/mock-tests" className={buttonClass("primary", "lg", "shrink-0")}>
                      Review Mock Tests
                    </Link>
                  </div>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-primary/10 pt-4 text-sm text-muted-foreground lg:justify-start">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck size={16} className="text-primary" />
                    {membership.plan === "lifetime" ? "Lifetime Access" : "Pass Guarantee not included"}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Award size={16} className="text-primary" />
                    All {TOTAL_TESTS} Mock Tests
                  </span>
                  <span className="flex items-center gap-1.5">
                    <BarChart3 size={16} className="text-primary" />
                    Track Progress
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Lightbulb size={16} className="text-primary" />
                    Smart Learning
                  </span>
                </div>
              </div>
            </div>

            {membership.plan === "premium" && (
              <div className={cardClass({ className: "mt-6 flex flex-col items-center justify-between gap-4 sm:flex-row" })}>
                <div className="flex items-center gap-4 text-center sm:text-left">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-btn bg-primary/10 text-primary">
                    <Crown size={22} />
                  </span>
                  <div>
                    <p className="font-semibold">Want the Pass Guarantee, and to stop worrying about renewals?</p>
                    <p className="text-sm text-muted-foreground">
                      Upgrade to Lifetime Access for a one-time {formatGbp(currentLifetimePrice)} - your Premium subscription
                      is cancelled automatically.
                    </p>
                  </div>
                </div>
                <form action={createLifetimeCheckoutSession}>
                  <button type="submit" className={buttonClass("primary", "md", "shrink-0")}>
                    Get Lifetime Access
                  </button>
                </form>
              </div>
            )}
          </div>
        ) : !hasFullAccess ? (
          <>
            <div className="mb-12">
              <h2 className="text-4xl font-normal">Three ways to prepare</h2>
              <p className="mt-3 text-muted-foreground">
                Try it free, subscribe for a month, or pay once and keep access forever.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className={cn(
                    "flex flex-col pt-6",
                    plan.id === "lifetime" ? "border-t-[6px] border-brand" : "border-t-2 border-foreground"
                  )}
                >
                  <h3 className="text-lg font-bold">{plan.name}</h3>
                  <p className="text-sm text-muted-foreground">{plan.description}</p>
                  {plan.originalPrice && (
                    <span className="mt-4 inline-flex w-fit rounded-full bg-success-bg px-2.5 py-1 text-xs font-semibold text-success">
                      Launch offer
                    </span>
                  )}
                  <p className="mt-3 flex items-baseline gap-2">
                    {plan.originalPrice && (
                      <span className="text-lg text-muted-foreground line-through">{plan.originalPrice}</span>
                    )}
                    <span className="font-serif text-6xl">{plan.price}</span>
                    {plan.period && <span className="text-muted-foreground">{plan.period}</span>}
                  </p>
                  <ul className="mb-8 mt-6 flex flex-col gap-2.5">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-success" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto">
                    {plan.id === "premium" ? (
                      <form action={createPremiumCheckoutSession}>
                        <button type="submit" className={buttonClass("primary", "lg", "w-full")}>
                          {plan.cta}
                        </button>
                      </form>
                    ) : plan.id === "lifetime" ? (
                      <form action={createLifetimeCheckoutSession}>
                        <button type="submit" className={buttonClass("accent", "lg", "w-full")}>
                          {plan.cta}
                        </button>
                      </form>
                    ) : (
                      <Link href={freeTestHref} className={buttonClass("secondary", "lg", "w-full")}>
                        {plan.cta}
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : null}
        </MarketingContainer>
      </section>

      {/* Guarantee - long-form text, so it keeps a narrower prose width
          even inside the wider marketing container. */}
      <section id="guarantee" className="border-t border-card-border">
        <MarketingContainer className="max-w-5xl py-24">
          <div className="text-center">
            <h2 className="text-4xl font-normal">Our Pass Guarantee</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
              We&apos;re confident our course will help you pass the Life in the UK Test. If you
              don&apos;t, you get a 100% refund of your Lifetime Access payment.
            </p>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-12 md:grid-cols-2">
            <div className="border-t-2 border-foreground pt-6">
              <h3 className="font-bold">To qualify, you must</h3>
              <ul className="mt-4 flex flex-col gap-3">
                {guaranteeConditions.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm">
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-success" />
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
                If you meet these conditions and still don&apos;t pass, send us your official Life
                in the UK Test result email or result letter, and we&apos;ll refund your Lifetime
                Access payment in full. This includes Lifetime Access bought in our Android app,
                which we refund through Google Play.
              </p>
              <p className="mt-3 text-sm font-medium">
                No hidden terms. No small-print surprises. Just a genuine safety net.
              </p>
            </div>

            <div className="border-t-2 border-foreground pt-6">
              <h3 className="font-bold">Eligibility</h3>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                To verify your eligibility for the Pass Guarantee, the details on your learning
                account must match your official test result:
              </p>
              <ul className="mt-4 flex flex-col gap-3">
                {eligibilityRules.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm">
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-success" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </MarketingContainer>
      </section>
    </div>
  );
}
