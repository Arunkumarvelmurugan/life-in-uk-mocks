import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { buttonClass } from "@/lib/ui";
import { SignInButton } from "../components/SignInButton";
import { navigate } from "../navigation";
import { buy, loadPlans, purchasesAvailable, restore, syncPurchases, type Plans } from "../purchases";
import { useSession } from "../session";

const TEST_COUNT = 17;

type Busy = "premium" | "lifetime" | "restore" | null;

export function Upgrade() {
  const { state, refresh } = useSession();
  const userId = state.status === "signedIn" ? state.user.id : null;
  const hasAccess = state.status === "signedIn" && state.hasAccess;
  const [plans, setPlans] = useState<Plans | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!userId || !purchasesAvailable()) return;
    let cancelled = false;
    loadPlans(userId)
      .then((p) => !cancelled && setPlans(p))
      .catch(() => !cancelled && setLoadFailed(true));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (state.status === "loading") return null;

  /** Tells our server to look at what the member owns, then shows the result. */
  async function finish(successMessage: string) {
    try {
      const result = await syncPurchases();
      await refresh();
      if (result.hasAccess) {
        setMessage(successMessage);
        setTimeout(() => navigate({ name: "home" }), 1800);
      } else {
        setMessage("We couldn't find a purchase on this Google account.");
      }
    } catch {
      // The payment itself went through; RevenueCat also tells our server directly.
      setMessage("Your purchase went through, but we couldn't update your account yet. It will appear shortly; or tap Restore purchases once you are online.");
    }
  }

  async function run(kind: Exclude<Busy, null>, action: () => Promise<string | null>) {
    setBusy(kind);
    setProblem(null);
    setMessage(null);
    try {
      const done = await action();
      if (done) await finish(done);
    } catch (err) {
      console.error("purchase failed", err);
      setProblem("Something went wrong with Google Play. You have not been charged unless Google says so. Please try again.");
    }
    setBusy(null);
  }

  return (
    <div className="px-4 py-8">
      <h1 className="text-4xl font-normal tracking-tight">Unlock all {TEST_COUNT} tests</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Every mock test with explanations, your progress kept in step across your phone and the website.
      </p>

      {state.status === "signedOut" ? (
        <div className="mt-6">
          <p className="mb-4 text-sm text-muted-foreground">Sign in first, so your purchase belongs to your account.</p>
          <SignInButton />
        </div>
      ) : hasAccess ? (
        <p role="status" className="mt-6 rounded-card border border-card-border bg-muted p-4 text-sm">
          You already have full access. Thank you!
        </p>
      ) : !purchasesAvailable() ? (
        <p role="status" className="mt-6 rounded-card border border-card-border bg-muted p-4 text-sm">
          Buying in the app isn&apos;t available in this version yet.
        </p>
      ) : loadFailed ? (
        <p role="alert" className="mt-6 text-sm text-danger">
          Couldn&apos;t load the plans from Google Play. Check your connection and try again later.
        </p>
      ) : !plans ? (
        <p className="mt-6 text-sm text-muted-foreground">Loading plans...</p>
      ) : (
        <div className="mt-6 space-y-4">
          {plans.premium && (
            <PlanCard
              title="Premium"
              price={`${plans.premium.product.priceString} / month`}
              points={[`All ${TEST_COUNT} mock tests`, "Explanations and Memory Tips", "Renews monthly until you cancel in Google Play"]}
              action="Subscribe"
              busy={busy === "premium"}
              disabled={busy !== null}
              onBuy={() =>
                run("premium", async () => ((await buy(state.user.id, plans.premium!)) ? "Premium unlocked. Good luck!" : null))
              }
            />
          )}
          {plans.lifetime && (
            <PlanCard
              title="Lifetime"
              price={`${plans.lifetime.product.priceString} once`}
              points={[
                `All ${TEST_COUNT} mock tests, forever`,
                "No renewals",
                "Backed by the Pass Guarantee: if you complete the study plan and still don't pass, we refund it",
              ]}
              action="Buy Lifetime"
              busy={busy === "lifetime"}
              disabled={busy !== null}
              onBuy={() =>
                run("lifetime", async () => ((await buy(state.user.id, plans.lifetime!)) ? "Lifetime unlocked. Good luck!" : null))
              }
            />
          )}
          {!plans.premium && !plans.lifetime && (
            <p role="status" className="text-sm text-muted-foreground">
              No plans are available right now. Please try again later.
            </p>
          )}

          <button
            type="button"
            disabled={busy !== null}
            onClick={() =>
              run("restore", async () => {
                await restore(state.user.id);
                return "Purchases restored.";
              })
            }
            className={buttonClass("secondary", "md", "w-full")}
          >
            {busy === "restore" ? "Checking..." : "Restore purchases"}
          </button>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Payment is taken by Google Play. Subscriptions renew automatically until cancelled in Google Play
            (Account &gt; Manage subscription); cancelling stops future renewals and you keep access until the end of the paid period. Prices include
            any taxes shown by Google.
          </p>
        </div>
      )}

      {message && (
        <p role="status" className="mt-5 rounded-card border border-card-border bg-muted p-4 text-sm">
          {message}
        </p>
      )}
      {problem && (
        <p role="alert" className="mt-5 text-sm text-danger">
          {problem}
        </p>
      )}
    </div>
  );
}

function PlanCard({
  title,
  price,
  points,
  action,
  busy,
  disabled,
  onBuy,
}: {
  title: string;
  price: string;
  points: string[];
  action: string;
  busy: boolean;
  disabled: boolean;
  onBuy: () => void;
}) {
  return (
    <div className="rounded-card border border-card-border bg-card p-5">
      <h2 className="text-2xl font-normal">{title}</h2>
      <p className="mt-1 text-lg font-medium">{price}</p>
      <ul className="mt-3 space-y-1.5 text-sm">
        {points.map((p) => (
          <li key={p} className="flex gap-2">
            <Check size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            {p}
          </li>
        ))}
      </ul>
      <button type="button" disabled={disabled} onClick={onBuy} className={buttonClass("primary", "lg", "mt-5 w-full")}>
        {busy ? "Opening Google Play..." : action}
      </button>
    </div>
  );
}
