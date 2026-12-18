import { useState } from "react";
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
import { buttonClass } from "@/lib/ui";
import { Reminders } from "../components/Reminders";
import { SignInButton } from "../components/SignInButton";
import { navigate } from "../navigation";
import { MANAGE_SUBSCRIPTIONS_URL, purchasesAvailable } from "../purchases";
import { useSession } from "../session";

const PLAN_LABELS: Record<string, string> = { free: "Free", premium: "Premium", lifetime: "Lifetime" };

export function Account() {
  const { state, signOut, deleteAccount } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (state.status === "loading") return null;

  if (state.status === "signedOut") {
    return (
      <div className="space-y-10 px-4 py-8">
        <section>
          <h1 className="text-4xl font-normal tracking-tight">Account</h1>
          <p className="mb-5 mt-3 text-sm leading-relaxed text-muted-foreground">
            Sign in to use your Premium or Lifetime membership and keep your progress in step with the website.
          </p>
          <SignInButton />
        </section>
        <Reminders />
      </div>
    );
  }

  return (
    <div className="px-4 py-8">
      <h1 className="text-4xl font-normal tracking-tight">Account</h1>

      <dl className="mt-6 divide-y divide-card-border border-y border-card-border">
        <div className="py-4">
          <dt className="text-sm text-muted-foreground">Name</dt>
          <dd className="mt-0.5 font-medium">{state.user.name ?? "-"}</dd>
        </div>
        <div className="py-4">
          <dt className="text-sm text-muted-foreground">Email</dt>
          <dd className="mt-0.5 font-medium [overflow-wrap:anywhere]">{state.user.email ?? "-"}</dd>
        </div>
        <div className="py-4">
          <dt className="text-sm text-muted-foreground">Plan</dt>
          <dd className="mt-0.5 font-medium">
            {state.plan === "premium" && !state.hasAccess ? "Premium (expired)" : (PLAN_LABELS[state.plan] ?? state.plan)}
          </dd>
        </div>
      </dl>

      {!state.hasAccess && purchasesAvailable() && (
        <button type="button" onClick={() => navigate({ name: "upgrade" })} className={buttonClass("primary", "lg", "mt-6 w-full")}>
          Unlock all tests
        </button>
      )}
      {state.plan === "premium" && state.hasAccess && (
        state.billingProvider === "google_play" ? (
          <a
            href={MANAGE_SUBSCRIPTIONS_URL}
            target="_blank"
            rel="noreferrer"
            className={buttonClass("secondary", "lg", "mt-6 w-full")}
          >
            Manage subscription in Google Play
          </a>
        ) : (
          <p className="mt-6 text-sm text-muted-foreground">
            Your subscription is managed in your account on the website.
          </p>
        )
      )}

      <button
        type="button"
        onClick={() => signOut()}
        className={buttonClass("secondary", "lg", "mt-8 w-full")}
      >
        Sign out
      </button>

      <div className="mt-12">
        <Reminders />
      </div>

      <h2 className="mt-12 border-b-2 border-foreground pb-3 text-2xl font-normal">Delete account</h2>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
        Permanently deletes your account, your test progress and any messages you sent us. A
        Premium subscription is cancelled with no refund (a Google Play subscription must be cancelled in Google Play first), and a Lifetime plan is lost. Payment
        records are kept for tax purposes, without your name or email.
      </p>

      <AlertDialog>
        <AlertDialogTrigger asChild>
          <button type="button" className={buttonClass("secondary", "lg", "mt-5 w-full border-danger text-danger")}>
            Delete my account
          </button>
        </AlertDialogTrigger>
        <AlertDialogContent className="rounded-panel">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif text-2xl font-normal">Delete your account?</AlertDialogTitle>
            <AlertDialogDescription>This can&apos;t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my account</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={async () => {
                setDeleting(true);
                setError(await deleteAccount());
                setDeleting(false);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
