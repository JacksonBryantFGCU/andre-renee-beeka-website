"use client";

import { useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { contactFormContent } from "@/data/contact";

type FieldName = "name" | "email" | "message" | "consent";
type Errors = Partial<Record<FieldName, string>>;

const field =
  "w-full border border-sand bg-sleeve px-[14px] text-[17px] text-ink " +
  "aria-[invalid=true]:border-denim-deep";

const label =
  "mb-[8px] block font-meta text-[17px] tracking-[0.1em] text-graphite uppercase";

/** Email shape only — the real check is whether a message can be delivered. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function RequiredMark() {
  return (
    <>
      <span aria-hidden="true"> *</span>
      <span className="sr-only"> (required)</span>
    </>
  );
}

/**
 * Contact form — visual and validation prototype only.
 *
 * DEFERRED: submission is not integrated. There is no API route, server
 * action, mail provider, or spam check behind this form, and adding one is a
 * later phase. Submitting validates locally, then says plainly that nothing was
 * sent. It must never claim a message was delivered.
 *
 * Values are read from the submitted form rather than mirrored into state, so
 * nothing typed here is retained anywhere.
 */
export function ContactForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const formId = useId();

  const id = (name: string) => `${formId}-${name}`;
  const errorId = (name: FieldName) => `${formId}-${name}-error`;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    // No request is made: nothing may leave the page.
    event.preventDefault();

    const data = new FormData(event.currentTarget);
    const next: Errors = {};

    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();

    if (!name) next.name = "Enter your name.";
    if (!email) next.email = "Enter your email address.";
    else if (!EMAIL.test(email)) next.email = "Enter a valid email address.";
    if (!message) next.message = "Enter a message.";
    if (!data.get("consent")) {
      next.consent = "Tick the box so Andre and Renee can reply.";
    }

    setErrors(next);
    const valid = Object.keys(next).length === 0;
    setSubmitted(valid);

    if (!valid) {
      // Move the user to the summary so the failure is not silent.
      requestAnimationFrame(() => summaryRef.current?.focus());
    }
  }

  const errorEntries = (
    ["name", "email", "message", "consent"] as FieldName[]
  ).flatMap((name) => (errors[name] ? [[name, errors[name]!] as const] : []));

  const describedBy = (name: FieldName) =>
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
          <label className={label} htmlFor={id("topic")}>
            {contactFormContent.labels.topic}
          </label>
          <select
            className={cn(field, "h-[52px]")}
            defaultValue={contactFormContent.topics[0]}
            id={id("topic")}
            name="topic"
          >
            {contactFormContent.topics.map((topic) => (
              <option key={topic}>{topic}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-[16px] md:grid-cols-2">
          <div>
            <label className={label} htmlFor={id("name")}>
              {contactFormContent.labels.name}
              <RequiredMark />
            </label>
            <input
              aria-describedby={describedBy("name")}
              aria-invalid={Boolean(errors.name)}
              className={cn(field, "h-[52px]")}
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
              {contactFormContent.labels.email}
              <RequiredMark />
            </label>
            <input
              aria-describedby={describedBy("email")}
              aria-invalid={Boolean(errors.email)}
              className={cn(field, "h-[52px]")}
              id={id("email")}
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
            {contactFormContent.labels.message}
            <RequiredMark />
          </label>
          <textarea
            aria-describedby={describedBy("message")}
            aria-invalid={Boolean(errors.message)}
            className={cn(field, "resize-y py-[14px] leading-[1.6]")}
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

        <div>
          <label
            className="flex items-start gap-[12px] text-[16px] leading-[1.6] text-ink-soft"
            htmlFor={id("consent")}
          >
            <input
              aria-describedby={describedBy("consent")}
              aria-invalid={Boolean(errors.consent)}
              className="mt-[3px] h-[18px] w-[18px] shrink-0 accent-stage-blue"
              id={id("consent")}
              name="consent"
              type="checkbox"
            />
            <span>
              {contactFormContent.labels.consent}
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
          {/* No loading state: there is no request to wait for. */}
          <Button size="lg" type="submit" variant="primary">
            {contactFormContent.labels.submit}
          </Button>
          <Meta className="text-graphite" size="sm" tracking="tight">
            Prototype form — not connected
          </Meta>
        </div>

        <div aria-live="polite" role="status">
          {submitted ? (
            <div className="border border-sand bg-sleeve px-[20px] py-[18px]">
              <Heading as="p" size="item">
                Nothing was sent
              </Heading>
              <Text className="mt-[8px] text-ink-soft" size="sm">
                {contactFormContent.notConnectedNotice}
              </Text>
            </div>
          ) : null}
        </div>
      </form>
    </div>
  );
}
