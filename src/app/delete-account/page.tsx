import Link from "next/link";
import { MarketingContainer } from "@/components/marketing-container";
import { PageHeading } from "@/components/page-heading";

export const metadata = {
  title: "Delete your account",
  description:
    "How to delete your Life in UK Mocks account and personal data, in the Android app or by emailing us, and what we keep.",
  alternates: {
    canonical: "/delete-account",
  },
};

const linkClasses = "font-medium text-primary hover:underline";

export default function DeleteAccountPage() {
  return (
    <MarketingContainer className="py-16">
      {/* Long-form text, so it keeps a narrower prose width. */}
      <div className="mx-auto max-w-3xl">
        <PageHeading title="Delete your account">
          <p>Life in UK Mocks</p>
          <p className="mt-1 text-sm">Last updated: 18 December 2026</p>
        </PageHeading>

        <div className="mt-10 flex flex-col gap-10 text-sm leading-relaxed text-foreground/80">
          <section>
            <h2 className="mb-3 text-lg font-semibold tracking-tight text-foreground">In the Android app</h2>
            <ol className="flex list-decimal flex-col gap-1.5 pl-5">
              <li>Open the Life in UK Mocks app and sign in.</li>
              <li>Tap the Account tab at the bottom.</li>
              <li>Scroll to Delete account and tap Delete my account.</li>
              <li>Tap Delete to confirm. Your account is deleted straight away.</li>
            </ol>
            <p className="mt-3">
              If you pay for Premium through Google Play, cancel the subscription in Google Play first (the app
              shows a Manage subscription button). Deleting your account does not cancel a Google Play
              subscription, so the app asks you to cancel it first and avoids you being charged again.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold tracking-tight text-foreground">Without the app</h2>
            <p>
              Email{" "}
              <a href="mailto:support@lifeinukmocks.co.uk?subject=Delete%20my%20account" className={linkClasses}>
                support@lifeinukmocks.co.uk
              </a>{" "}
              from the email address of your Life in UK Mocks account, with the subject &quot;Delete my account&quot;.
              You can also use our <Link href="/contact" className={linkClasses}>Contact page</Link>. We
              confirm your identity by replying to that address and delete the account within 30 days, usually
              much sooner.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold tracking-tight text-foreground">What is deleted</h2>
            <ul className="flex flex-col gap-1.5 pl-5">
              <li className="list-disc">Your name, display name, email address and profile picture.</li>
              <li className="list-disc">Your test answers, scores and progress.</li>
              <li className="list-disc">Messages you sent us through the Contact page.</li>
              <li className="list-disc">
                Your Premium subscription on our website, which is cancelled with no refund for the current
                period. A Lifetime plan ends with the account.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold tracking-tight text-foreground">What we keep</h2>
            <p>
              We must keep records of payments for tax and accounting. If you ever paid, we keep the payment
              record (plan, amount, date and payment reference) with your name and email removed, for as long as
              the law requires. If you never paid, nothing about you is kept. Signing in again with the same
              Google account afterwards creates a new, empty account.
            </p>
            <p className="mt-3">
              See our <Link href="/privacy-policy" className={linkClasses}>Privacy Policy</Link> for how we handle
              your data.
            </p>
          </section>
        </div>
      </div>
    </MarketingContainer>
  );
}
