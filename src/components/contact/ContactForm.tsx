"use client";

import { useEffect, useId, useRef, useState } from "react";
import { trackAnalyticsEvent } from "@/analytics/track";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import {
  isCountableContactConversion,
  mapSubmissionResponse,
  resolveInquiryType,
  validateContactFormValues,
  type ContactErrorCode,
  type ContactFieldErrors,
  type ContactFieldName,
  type ContactSubmissionOutcome,
} from "@/contact/form-state";
import { CONTACT_INQUIRY_TYPES, DEFAULT_CONTACT_INQUIRY_TYPE } from "@/contact/inquiry-types";
import type { PageContent } from "@/content/pages/defaults";
import { contactFormContent } from "@/data/contact";
import { FadeIn } from "@/motion/FadeIn";

const field =
  "w-full border border-sand bg-sleeve px-[14px] text-[17px] text-ink " +
  "aria-[invalid=true]:border-denim-deep disabled:cursor-not-allowed disabled:opacity-60";

const label =
  "mb-[8px] block font-meta text-[17px] tracking-[0.1em] text-graphite uppercase";

type SubmitState =
  | { phase: "idle" }
  | { phase: "submitting" }
  | { phase: "success" }
  | { phase: "error"; code: ContactErrorCode };

function RequiredMark() {
  return (
    <>
      <span aria-hidden="true"> *</span>
      <span className="sr-only"> (required)</span>
    </>
  );
}

interface ContactFormProps {
  /**
   * A published contact address, when the CMS supplies a valid one. Offered
   * as a direct alternative only if the form itself cannot deliver — never
   * an unverified or invented address.
   */
  fallbackEmail?: string | null;
  /** Labels and messages — editable in Studio → Pages → Contact page. */
  content?: PageContent<"contactPage">["form"];
}

/**
 * Contact form — submits to `POST /api/contact`, which delivers the message
 * to the site's fixed, server-configured recipient.
 *
 * This component knows nothing about how delivery works: not the provider,
 * not the destination address, not the sender address, and certainly not the
 * API key. It sends the visitor's own input and renders whichever coarse
 * outcome code the server returns.
 *
 * Success is only ever claimed on an explicit confirmation from the server.
 * Every other outcome says plainly that nothing was sent, and the entered
 * values are kept so the visitor can retry without retyping.
 */
export function ContactForm({ fallbackEmail, content = contactFormContent }: ContactFormProps) {
  const [errors, setErrors] = useState<ContactFieldErrors>({});
  const [state, setState] = useState<SubmitState>({ phase: "idle" });
  const summaryRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const formId = useId();

  /**
   * When the form became interactive. Sent so the server can discard a
   * submission completed implausibly fast. Set in an effect rather than at
   * render so it reflects the browser's clock, not the server's.
   */
  const formStartedAt = useRef<number | null>(null);
  useEffect(() => {
    formStartedAt.current = Date.now();
  }, []);

  const id = (name: string) => `${formId}-${name}`;
  const errorId = (name: ContactFieldName) => `${formId}-${name}-error`;
  const submitting = state.phase === "submitting";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Guards against a double submit from a fast second click or Enter press.
    if (submitting) return;

    const form = event.currentTarget;
    const data = new FormData(form);

    const values = {
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      inquiryType: String(data.get("inquiryType") ?? DEFAULT_CONTACT_INQUIRY_TYPE),
      message: String(data.get("message") ?? ""),
      consent: Boolean(data.get("consent")),
    };

    const nextErrors = validateContactFormValues(values);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setState({ phase: "idle" });
      // Move the visitor to the summary so the failure is not silent.
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }

    setState({ phase: "submitting" });

    const inquiryType = resolveInquiryType(values.inquiryType, DEFAULT_CONTACT_INQUIRY_TYPE);
    const honeypotValue = String(data.get("companyWebsite") ?? "");

    let outcome: ContactSubmissionOutcome;
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name.trim(),
          email: values.email.trim(),
          inquiryType,
          message: values.message,
          consent: true,
          // Honeypot: submitted deliberately, and empty for any real visitor.
          companyWebsite: honeypotValue,
          ...(formStartedAt.current !== null ? { formStartedAt: formStartedAt.current } : {}),
        }),
      });

      const payload = await response.json().catch(() => null);
      outcome = mapSubmissionResponse(response.status, payload);
    } catch {
      // The request never reached the server. Nothing was sent.
      outcome = { status: "error", code: "network" } as const;
    }

    if (outcome.status === "success") {
      // Only counted when the server confirmed delivery AND this submission
      // was not one the server silently discarded as spam — see
      // `isCountableContactConversion` for why the browser has to make that
      // second judgement itself. The event carries the inquiry type and
      // nothing else: no name, no address, no message, no request identifier.
      if (
        isCountableContactConversion({
          companyWebsite: honeypotValue,
          formStartedAt: formStartedAt.current,
        })
      ) {
        trackAnalyticsEvent("contact_form_sent", { inquiryType });
      }

      setErrors({});
      setState({ phase: "success" });
      // Only a confirmed send clears what the visitor typed.
      form.reset();
      formStartedAt.current = Date.now();
    } else {
      if (outcome.code === "validation" && outcome.fields?.length) {
        setErrors(
          Object.fromEntries(
            outcome.fields.map((name) => [name, "Check this field and try again."]),
          ) as ContactFieldErrors,
        );
      }
      setState({ phase: "error", code: outcome.code });
    }

    // Send focus to the outcome only once the request has settled, so it is
    // never moved out from under someone still typing.
    requestAnimationFrame(() => resultRef.current?.focus());
  }

  const errorEntries = (
    ["name", "email", "message", "consent"] as ContactFieldName[]
  ).flatMap((name) => (errors[name] ? [[name, errors[name]!] as const] : []));

  const describedBy = (name: ContactFieldName) =>
    errors[name] ? errorId(name) : undefined;

  return (
    <div className="border border-sand bg-cream p-[24px] md:p-[34px]">
      {errorEntries.length > 0 ? (
        <div
          className="mb-[24px] border-l-[3px] border-denim-deep bg-sleeve px-[20px] py-[18px]"
          ref={summaryRef}
          role="alert"
          tabIndex={-1}
        >
          <Meta className="block text-denim-deep" size="sm">
            {errorEntries.length === 1
              ? "1 field needs attention"
              : `${errorEntries.length} fields need attention`}
          </Meta>
          <ul className="mt-[10px] flex list-none flex-col gap-[6px] p-0">
            {errorEntries.map(([name, message]) => (
              <li key={name}>
                <a
                  className="text-[17px] text-denim underline underline-offset-[3px]"
                  href={`#${id(name)}`}
                >
                  {message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <form className="grid gap-[20px]" noValidate onSubmit={handleSubmit}>
        <div>
          <label className={label} htmlFor={id("inquiryType")}>
            {content.labels.topic}
          </label>
          <select
            className={cn(field, "h-[52px]")}
            defaultValue={DEFAULT_CONTACT_INQUIRY_TYPE}
            disabled={submitting}
            id={id("inquiryType")}
            name="inquiryType"
          >
            {CONTACT_INQUIRY_TYPES.map((type) => (
              <option key={type.id} value={type.id}>
                {type.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-[16px] md:grid-cols-2">
          <div>
            <label className={label} htmlFor={id("name")}>
              {content.labels.name}
              <RequiredMark />
            </label>
            <input
              aria-describedby={describedBy("name")}
              aria-invalid={Boolean(errors.name)}
              autoComplete="name"
              className={cn(field, "h-[52px]")}
              disabled={submitting}
              id={id("name")}
              name="name"
              required
            />
            {errors.name ? (
              <Meta className="mt-[8px] block text-denim-deep" size="xs" id={errorId("name")}>
                {errors.name}
              </Meta>
            ) : null}
          </div>

          <div>
            <label className={label} htmlFor={id("email")}>
              {content.labels.email}
              <RequiredMark />
            </label>
            <input
              aria-describedby={describedBy("email")}
              aria-invalid={Boolean(errors.email)}
              autoComplete="email"
              className={cn(field, "h-[52px]")}
              disabled={submitting}
              id={id("email")}
              inputMode="email"
              name="email"
              required
              type="email"
            />
            {errors.email ? (
              <Meta className="mt-[8px] block text-denim-deep" size="xs" id={errorId("email")}>
                {errors.email}
              </Meta>
            ) : null}
          </div>
        </div>

        <div>
          <label className={label} htmlFor={id("message")}>
            {content.labels.message}
            <RequiredMark />
          </label>
          <textarea
            aria-describedby={describedBy("message")}
            aria-invalid={Boolean(errors.message)}
            className={cn(field, "resize-y py-[14px] leading-[1.6]")}
            disabled={submitting}
            id={id("message")}
            name="message"
            required
            rows={5}
          />
          {errors.message ? (
            <Meta className="mt-[8px] block text-denim-deep" size="xs" id={errorId("message")}>
              {errors.message}
            </Meta>
          ) : null}
        </div>

        {/*
          Honeypot. `aria-hidden` plus `tabIndex={-1}` keep it out of the
          accessibility tree and the focus order entirely, so it is never
          announced or reachable by keyboard, while remaining a real form
          control that submits its (empty) value for the server to check.
          `hidden` alone is avoided because some bots skip hidden inputs.
        */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-[9999px] h-px w-px overflow-hidden opacity-0"
        >
          <label htmlFor={id("companyWebsite")}>Company website</label>
          <input
            autoComplete="off"
            defaultValue=""
            id={id("companyWebsite")}
            name="companyWebsite"
            tabIndex={-1}
            type="text"
          />
        </div>

        <div>
          <label
            className="flex items-start gap-[12px] text-[16px] leading-[1.6] text-ink-soft"
            htmlFor={id("consent")}
          >
            <input
              aria-describedby={describedBy("consent")}
              aria-invalid={Boolean(errors.consent)}
              className="mt-[3px] h-[18px] w-[18px] shrink-0 accent-stage-blue"
              disabled={submitting}
              id={id("consent")}
              name="consent"
              type="checkbox"
            />
            <span>
              {content.labels.consent}
              <RequiredMark />
            </span>
          </label>
          {errors.consent ? (
            <Meta className="mt-[8px] block text-denim-deep" size="xs" id={errorId("consent")}>
              {errors.consent}
            </Meta>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-[14px]">
          <Button disabled={submitting} size="lg" type="submit" variant="primary">
            {submitting
              ? content.labels.submitting
              : content.labels.submit}
          </Button>
          {submitting ? (
            <FadeIn travel={0}>
              <Meta className="text-graphite" size="sm" tracking="tight">
                {content.status.submitting}
              </Meta>
            </FadeIn>
          ) : null}
        </div>

        {/*
          One live region for every outcome. `polite` so it is announced at a
          natural pause rather than interrupting, and `tabIndex={-1}` so focus
          can be placed on the result once the request has settled.
        */}
        {/*
          The animation goes INSIDE this element, never around it. This div is
          the live region and the focus target the submit handler moves to, so
          it must exist, keep its identity, and stay focusable across every
          state change — only the outcome panels within it animate.
        */}
        <div aria-live="polite" ref={resultRef} role="status" tabIndex={-1}>
          {state.phase === "success" ? (
            <FadeIn className="border border-sand bg-sleeve px-[20px] py-[18px]">
              <Heading as="p" size="item">
                {content.status.successHeading}
              </Heading>
              <Text className="mt-[8px] text-ink-soft" size="sm">
                {content.status.successBody}
              </Text>
            </FadeIn>
          ) : null}

          {state.phase === "error" ? (
            <FadeIn className="border-l-[3px] border-denim-deep bg-sleeve px-[20px] py-[18px]">
              <Heading as="p" size="item">
                {content.status.errorHeading}
              </Heading>
              <Text className="mt-[8px] text-ink-soft" size="sm">
                {content.status.errors[state.code]}
              </Text>
              {fallbackEmail &&
              (state.code === "deliveryUnavailable" || state.code === "deliveryFailed") ? (
                <Text className="mt-[8px] text-ink-soft" size="sm">
                  You can email{" "}
                  <a
                    className="text-denim underline underline-offset-[3px]"
                    href={`mailto:${fallbackEmail}`}
                  >
                    {fallbackEmail}
                  </a>{" "}
                  directly instead.
                </Text>
              ) : null}
            </FadeIn>
          ) : null}
        </div>
      </form>
    </div>
  );
}
