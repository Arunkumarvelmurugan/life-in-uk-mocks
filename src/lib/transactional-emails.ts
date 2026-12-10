import "server-only";
import { resend, TRANSACTIONAL_FROM_EMAIL } from "@/lib/resend";
import { supabaseAdmin } from "@/lib/supabase";
import { TOTAL_TESTS, QUESTIONS_PER_TEST } from "@/lib/tests";
import {
  isLaunchOfferActive,
  REGULAR_PRICE_LIFETIME_GBP,
  LAUNCH_PRICE_LIFETIME_GBP,
  LAUNCH_OFFER_ENDS,
} from "@/lib/pricing";

const APP_NAME = "Life in UK Mocks";
const BRAND_COLOR = "#4f46e5";
const FROM = `${APP_NAME} <${TRANSACTIONAL_FROM_EMAIL}>`;

function siteUrl(path: string) {
  const base = process.env.SITE_URL ?? "http://localhost:3000";
  return `${base}${path}`;
}

// display_name is free-text set by the user (src/lib/account-actions.ts) and
// gets interpolated into raw HTML here, unlike JSX which auto-escapes - must
// encode it manually before it reaches the template.
function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function emailShell(preheader: string, bodyHtml: string) {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background-color:#f8fafc;font-family:Arial,Helvetica,sans-serif;">
    <span style="display:none;font-size:1px;color:#f8fafc;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${preheader}</span>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
            <tr>
              <td style="background:${BRAND_COLOR};padding:20px 32px;">
                <img
                  src="${siteUrl("/email-logo.png")}"
                  alt="${APP_NAME}"
                  width="176"
                  height="32"
                  style="display:block;width:176px;height:32px;border:0;"
                />
              </td>
            </tr>
            <tr>
              <td style="padding:32px;color:#0f172a;font-size:15px;line-height:1.6;">
                ${bodyHtml}
              </td>
            </tr>
          </table>
          <p style="color:#94a3b8;font-size:12px;margin-top:16px;">
            ${APP_NAME} - Independent practice resource, not affiliated with the UK government.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function button(label: string, href: string) {
  return `<a href="${href}" style="display:inline-block;margin-top:20px;padding:12px 24px;background:${BRAND_COLOR};color:#ffffff;text-decoration:none;font-weight:600;border-radius:8px;font-size:14px;">${label}</a>`;
}

/** Plain-text fallback link shown under a button, for clients that strip styled buttons. */
function fallbackLink(href: string) {
  return `
    <p style="margin:16px 0 0;font-size:13px;color:#64748b;">
      If the button doesn't work, visit:<br />
      <a href="${href}" style="color:${BRAND_COLOR};word-break:break-all;">${href}</a>
    </p>
  `;
}

export async function sendWelcomeEmail({ email, name }: { email: string; name?: string | null }) {
  const firstName = name?.split(" ")[0] ? escapeHtml(name.split(" ")[0]) : undefined;
  const mockTestsUrl = siteUrl("/mock-tests");
  try {
    await resend.emails.send({
      from: FROM,
      to: email,
      subject: `Welcome to ${APP_NAME}! 🎉`,
      html: emailShell(
        `Your account is ready - Mock Test 1 is unlocked and waiting for you.`,
        `
          <p style="margin:0 0 16px;">Hi${firstName ? ` ${firstName}` : ""},</p>
          <p style="margin:0 0 16px;">Thanks for creating your account.</p>
          <p style="margin:0 0 16px;">
            Your account is ready, and Mock Test 1 has already been unlocked for you -
            completely free.
          </p>
          <p style="margin:0 0 8px;">Every mock test includes:</p>
          <ul style="margin:0 0 16px;padding-left:20px;">
            <li style="margin-bottom:4px;">${QUESTIONS_PER_TEST} timed questions like the official test</li>
            <li style="margin-bottom:4px;">Instant results</li>
            <li style="margin-bottom:4px;">Plain-English explanations for every answer</li>
            <li>Memory tips to help you remember key facts</li>
          </ul>
          <p style="margin:0 0 16px;">Ready to begin?</p>
          ${button("Take Your Free Mock Test", mockTestsUrl)}
          ${fallbackLink(mockTestsUrl)}
          <p style="margin:24px 0 16px;">
            Need help? Simply reply to this email or contact us at
            <a href="mailto:support@lifeinukmocks.co.uk" style="color:${BRAND_COLOR};">support@lifeinukmocks.co.uk</a>.
          </p>
          <p style="margin:0 0 4px;">Good luck with your preparation!</p>
          <p style="margin:0;">The ${APP_NAME} Team</p>
        `
      ),
    });
  } catch (error) {
    console.error("Failed to send welcome email:", error);
  }
}

function formatAmount(amountPence: number, currency: string) {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amountPence / 100);
}

const PLAN_LABELS = {
  premium: "Premium (Renews every 30 days)",
  lifetime: "Lifetime Access",
} as const;

const PLAN_TITLES = {
  premium: "Premium",
  lifetime: "Lifetime Access",
} as const;

const PLAN_INTROS = {
  premium: "your Life in UK Mocks Premium subscription is now active",
  lifetime: "you now have Life in UK Mocks Lifetime Access",
} as const;

export async function sendPaymentConfirmationEmail({
  email,
  name,
  plan,
  amountPence,
  currency,
}: {
  email: string;
  name?: string | null;
  plan: "premium" | "lifetime";
  amountPence: number;
  currency: string;
}) {
  const firstName = name?.split(" ")[0] ? escapeHtml(name.split(" ")[0]) : undefined;
  const amount = formatAmount(amountPence, currency);
  const detailsHeading = plan === "premium" ? "Subscription Details" : "Purchase Details";
  try {
    await resend.emails.send({
      from: FROM,
      to: email,
      subject: `Payment Successful - Welcome to ${APP_NAME} ${PLAN_TITLES[plan]} 🎉`,
      html: emailShell(
        `Payment received: ${amount} for ${PLAN_LABELS[plan]}.`,
        `
          <p style="margin:0 0 16px;">Hi${firstName ? ` ${firstName}` : ""},</p>
          <p style="margin:0 0 16px;">
            Thank you for your purchase! Your payment has been received successfully, and
            ${PLAN_INTROS[plan]}.
          </p>
          <p style="margin:0 0 8px;font-weight:600;">${detailsHeading}</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;background:#f8fafc;border-radius:8px;">
            <tr>
              <td style="padding:16px;font-size:14px;color:#475569;">Plan</td>
              <td style="padding:16px;font-size:14px;color:#0f172a;font-weight:600;text-align:right;">${PLAN_LABELS[plan]}</td>
            </tr>
            <tr>
              <td style="padding:0 16px 16px;font-size:14px;color:#475569;">Amount Paid</td>
              <td style="padding:0 16px 16px;font-size:14px;color:#0f172a;font-weight:600;text-align:right;">${amount}</td>
            </tr>
            <tr>
              <td style="padding:0 16px 16px;font-size:14px;color:#475569;">Status</td>
              <td style="padding:0 16px 16px;font-size:14px;color:#16a34a;font-weight:600;text-align:right;">✅ Active</td>
            </tr>
          </table>
          <p style="margin:0 0 16px;">
            All ${TOTAL_TESTS} mock tests are unlocked and ready whenever you are.
          </p>
          ${button("Go to Mock Tests", siteUrl("/mock-tests"))}
          <p style="margin:24px 0 16px;">
            Need help? Simply reply to this email or contact us at
            <a href="mailto:support@lifeinukmocks.co.uk" style="color:${BRAND_COLOR};">support@lifeinukmocks.co.uk</a>.
          </p>
          <p style="margin:0 0 4px;">Thank you for choosing ${APP_NAME}.</p>
          <p style="margin:0;">- The ${APP_NAME} Team</p>
        `
      ),
    });
  } catch (error) {
    console.error("Failed to send payment confirmation email:", error);
  }
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(new Date(iso));
}

export async function sendRenewalReminderEmail({
  email,
  name,
  renewalDate,
  amountPence,
  currency,
}: {
  email: string;
  name?: string | null;
  renewalDate: string;
  amountPence: number;
  currency: string;
}) {
  const firstName = name?.split(" ")[0] ? escapeHtml(name.split(" ")[0]) : undefined;
  const amount = formatAmount(amountPence, currency);
  const date = formatDate(renewalDate);
  try {
    await resend.emails.send({
      from: FROM,
      to: email,
      subject: `Your Premium subscription renews on ${date}`,
      html: emailShell(
        `Renewing on ${date} for ${amount} - charged automatically, no action needed.`,
        `
          <p style="margin:0 0 16px;">Hi${firstName ? ` ${firstName}` : ""},</p>
          <p style="margin:0 0 16px;">
            This is a friendly reminder that your ${APP_NAME} Premium subscription will renew
            on <strong>${date}</strong>.
          </p>
          <p style="margin:0 0 16px;">
            On that date, we'll automatically charge ${amount} to your saved payment method,
            so you can continue enjoying uninterrupted access to all Premium features.
          </p>
          <p style="margin:0 0 8px;">Your Premium subscription includes:</p>
          <ul style="margin:0 0 16px;padding-left:20px;list-style:none;">
            <li style="margin-bottom:4px;">✅ Access to all ${TOTAL_TESTS} mock tests</li>
            <li style="margin-bottom:4px;">✅ Instant results and detailed explanations</li>
            <li style="margin-bottom:4px;">✅ Memory tips for every question</li>
            <li>✅ Unlimited practice until you're ready for the official test</li>
          </ul>
          <p style="margin:0 0 16px;">
            If you're happy with your subscription, there's nothing you need to do.
          </p>
          <p style="margin:0 0 16px;">
            If you'd like to update your payment method, change your plan, or cancel before
            your renewal date, you can manage your subscription at any time from your account.
          </p>
          ${button("Manage Subscription", siteUrl("/account"))}
          <p style="margin:24px 0 16px;">
            Need help? Simply reply to this email or contact us at
            <a href="mailto:support@lifeinukmocks.co.uk" style="color:${BRAND_COLOR};">support@lifeinukmocks.co.uk</a>.
          </p>
          <p style="margin:0 0 4px;">Thank you for choosing ${APP_NAME}.</p>
          <p style="margin:0;">- The ${APP_NAME} Team</p>
        `
      ),
    });
  } catch (error) {
    console.error("Failed to send renewal reminder email:", error);
  }
}

function formatGbp(amount: number) {
  return `£${amount.toFixed(2)}`;
}

/**
 * Pure render for the one-off "upgrade reminder" campaign email (not
 * triggered by any automated flow) - separated from sendUpgradeReminderEmail
 * so a preview route can show the exact HTML without calling Resend.
 */
export function renderUpgradeReminderEmail({ name }: { name?: string | null }) {
  const firstName = name?.split(" ")[0] ? escapeHtml(name.split(" ")[0]) : undefined;
  const pricingUrl = siteUrl("/#pricing");
  const launchActive = isLaunchOfferActive();
  // LAUNCH_OFFER_ENDS is stored as 23:59:59 UTC on the intended last day -
  // must pin timeZone, otherwise a server running east of Greenwich rolls
  // this into the next calendar day.
  const offerEndsDate = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeZone: "Europe/London",
  }).format(LAUNCH_OFFER_ENDS);

  const subject = launchActive
    ? `Your ${formatGbp(LAUNCH_PRICE_LIFETIME_GBP)} launch price ends ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "Europe/London" }).format(LAUNCH_OFFER_ENDS)}`
    : `Still preparing for the Life in the UK Test?`;

  const html = emailShell(
    launchActive
      ? `Lifetime Access is ${formatGbp(LAUNCH_PRICE_LIFETIME_GBP)} until ${offerEndsDate} - then it goes back up to ${formatGbp(REGULAR_PRICE_LIFETIME_GBP)}.`
      : `Mock Test 1 is free - here's what unlocking the rest gets you.`,
    `
      <p style="margin:0 0 16px;">Hi${firstName ? ` ${firstName}` : ""},</p>
      <p style="margin:0 0 16px;">
        You created a ${APP_NAME} account, which includes Mock Test 1 for free. The
        other ${TOTAL_TESTS - 1} tests aren't unlocked yet.
      </p>
      <p style="margin:0 0 8px;">Full access includes:</p>
      <ul style="margin:0 0 16px;padding-left:20px;list-style:none;">
        <li style="margin-bottom:4px;">✅ All ${TOTAL_TESTS} mock tests, ${QUESTIONS_PER_TEST} questions each</li>
        <li style="margin-bottom:4px;">✅ A plain-English explanation for every answer</li>
        <li style="margin-bottom:4px;">✅ Memory tips and quick rules to help facts stick</li>
        <li>✅ With Lifetime Access: our 100% Pass Guarantee</li>
      </ul>
      ${
        launchActive
          ? `<p style="margin:0 0 16px;">
              For a limited time, Lifetime Access is <strong>${formatGbp(LAUNCH_PRICE_LIFETIME_GBP)}</strong>
              <span style="text-decoration:line-through;color:#94a3b8;">${formatGbp(REGULAR_PRICE_LIFETIME_GBP)}</span> -
              a one-time payment, kept forever. This price ends <strong>${offerEndsDate}</strong>.
            </p>`
          : `<p style="margin:0 0 16px;">
              Lifetime Access is a one-time payment of ${formatGbp(REGULAR_PRICE_LIFETIME_GBP)} that
              never expires, or you can subscribe monthly instead.
            </p>`
      }
      ${button("See Plans & Pricing", pricingUrl)}
      ${fallbackLink(pricingUrl)}
      <p style="margin:24px 0 16px;">
        Questions before you decide? Just reply to this email or contact us at
        <a href="mailto:support@lifeinukmocks.co.uk" style="color:${BRAND_COLOR};">support@lifeinukmocks.co.uk</a>.
      </p>
      <p style="margin:0 0 4px;">Good luck with your preparation!</p>
      <p style="margin:0;">The ${APP_NAME} Team</p>
      <p style="margin:24px 0 0;font-size:12px;color:#64748b;">
        Don't want emails like this? Reply "unsubscribe" and we won't send any more.
      </p>
    `
  );

  return { subject, html };
}

/**
 * Sends the campaign email rendered above, unless the user has opted out
 * (users.marketing_opted_out_at, see scripts/add-marketing-opt-out.sql). The
 * check lives here so no bulk send can forget it. Returns the outcome instead
 * of swallowing errors like the automated flows above, since a bulk-send
 * script needs a per-recipient result to report back.
 */
export async function sendUpgradeReminderEmail({
  email,
  name,
}: {
  email: string;
  name?: string | null;
}): Promise<"sent" | "opted-out" | "failed"> {
  const { subject, html } = renderUpgradeReminderEmail({ name });
  try {
    // If the opt-out status can't be read, don't send.
    const { data: optedOut, error: lookupError } = await supabaseAdmin
      .from("users")
      .select("id")
      .eq("email", email)
      .not("marketing_opted_out_at", "is", null)
      .limit(1);
    if (lookupError) {
      console.error("Failed to check email opt-out:", lookupError.message);
      return "failed";
    }
    if (optedOut.length > 0) return "opted-out";

    // replyTo matters: FROM is a no-reply address, and this email asks people
    // to reply "unsubscribe". Resend reports API failures in `error` rather
    // than throwing, so it has to be checked explicitly.
    const { error } = await resend.emails.send({
      from: FROM,
      to: email,
      replyTo: "support@lifeinukmocks.co.uk",
      subject,
      html,
    });
    if (error) {
      console.error("Failed to send upgrade reminder email:", error);
      return "failed";
    }
    return "sent";
  } catch (error) {
    console.error("Failed to send upgrade reminder email:", error);
    return "failed";
  }
}
