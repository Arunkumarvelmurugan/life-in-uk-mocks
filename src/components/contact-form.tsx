"use client";

import { useState, useActionState } from "react";
import { Send, CheckCircle2, AlertCircle, User, Mail, Tag, MessageSquare } from "lucide-react";
import { submitContactMessage, type ContactFormState } from "@/lib/contact-actions";
import { buttonClass } from "@/lib/ui";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

const TOPICS = [
  { value: "general", label: "General question" },
  { value: "guarantee", label: "Pass Guarantee / refund claim" },
  { value: "billing", label: "Billing" },
  { value: "technical", label: "Technical issue" },
  { value: "other", label: "Other" },
];

const initialState: ContactFormState = { status: "idle" };

// Extra left padding leaves room for each field's icon.
const fieldClasses = "peer rounded-btn bg-card pl-10";
const iconClasses = "pointer-events-none absolute left-3 text-muted-foreground";

// A floating label: it sits where a placeholder would, and lifts onto the top
// border once the field is focused or filled. Fields pass placeholder=" " so
// CSS can tell whether they are empty.
const liftedClasses =
  "pointer-events-none absolute left-3 top-0 -translate-y-1/2 bg-card px-1 text-xs text-muted-foreground transition-all duration-200 motion-reduce:transition-none";
const floatingClasses = `${liftedClasses} peer-placeholder-shown:left-9 peer-placeholder-shown:text-sm peer-focus:left-3 peer-focus:top-0 peer-focus:text-xs peer-focus:text-primary`;

export function ContactForm({
  defaultName,
  defaultEmail,
}: {
  defaultName?: string;
  defaultEmail?: string;
}) {
  // Remounting via key gives a fresh useActionState instance, so "Send
  // another message" actually resets the form instead of being stuck on
  // the success screen (which persists otherwise - clicking "Contact" in
  // the header while already on /contact doesn't remount the page).
  const [formKey, setFormKey] = useState(0);

  return (
    <ContactFormInner
      key={formKey}
      defaultName={defaultName}
      defaultEmail={defaultEmail}
      onSendAnother={() => setFormKey((k) => k + 1)}
    />
  );
}

function ContactFormInner({
  defaultName,
  defaultEmail,
  onSendAnother,
}: {
  defaultName?: string;
  defaultEmail?: string;
  onSendAnother: () => void;
}) {
  const [state, formAction, pending] = useActionState(submitContactMessage, initialState);

  if (state.status === "success") {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <CheckCircle2 size={32} className="text-success" />
        <p className="text-lg font-semibold text-success">Message sent</p>
        <p className="text-sm text-muted-foreground">
          Thanks for reaching out - we&apos;ll get back to you as soon as we can.
        </p>
        <button
          onClick={onSendAnother}
          className="mt-2 cursor-pointer text-sm font-medium text-primary hover:underline"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-5">
      {state.status === "error" && (
        <div className="flex items-center gap-2 rounded-lg border border-danger-border bg-danger-bg px-4 py-2.5 text-sm text-danger">
          <AlertCircle size={16} className="shrink-0" />
          {state.message}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="relative">
          <Input id="contact-name" name="name" defaultValue={defaultName} required placeholder=" " className={`h-13 ${fieldClasses}`} />
          <User size={16} className={`${iconClasses} top-1/2 -translate-y-1/2`} />
          <Label htmlFor="contact-name" className={`${floatingClasses} peer-placeholder-shown:top-1/2`}>
            Name
          </Label>
        </div>
        <div className="relative">
          <Input id="contact-email" name="email" type="email" defaultValue={defaultEmail} required placeholder=" " className={`h-13 ${fieldClasses}`} />
          <Mail size={16} className={`${iconClasses} top-1/2 -translate-y-1/2`} />
          <Label htmlFor="contact-email" className={`${floatingClasses} peer-placeholder-shown:top-1/2`}>
            Email
          </Label>
        </div>
      </div>

      <div className="relative">
        <NativeSelect id="contact-topic" name="topic" defaultValue="general" className={`h-13 ${fieldClasses}`}>
          {TOPICS.map((t) => (
            <NativeSelectOption key={t.value} value={t.value}>
              {t.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Tag size={16} className={`${iconClasses} top-1/2 -translate-y-1/2`} />
        {/* A select always has a value, so its label stays lifted. */}
        <Label htmlFor="contact-topic" className={liftedClasses}>
          Topic
        </Label>
      </div>

      <div className="relative">
        <Textarea id="contact-message" name="message" required placeholder=" " className={`min-h-40 pt-4 ${fieldClasses}`} />
        <MessageSquare size={16} className={`${iconClasses} top-4.5`} />
        <Label htmlFor="contact-message" className={`${floatingClasses} peer-placeholder-shown:top-6.5`}>
          How can we help?
        </Label>
      </div>

      <button type="submit" disabled={pending} className={buttonClass("primary", "lg")}>
        <Send size={16} />
        {pending ? "Sending..." : "Send message"}
      </button>
    </form>
  );
}
