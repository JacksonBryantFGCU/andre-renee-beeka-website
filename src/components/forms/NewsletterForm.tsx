"use client";

import { useId, useState } from "react";
import { mailingListContent } from "@/data/home";

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;

/**
 * Mailing-list form — user interface only.
 *
 * NO MAILING-LIST PROVIDER IS CONNECTED. Submission is prevented, nothing is
 * sent over the network, and no address is stored anywhere. The confirmation
 * message says so explicitly rather than implying a successful subscription.
 */
export function NewsletterForm() {
  const inputId = useId();
  const errorId = useId();
  const [email, setEmail] = useState("");
  const [error, setError] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    // No provider is wired up, so the submission never leaves the browser.
    event.preventDefault();

    if (!EMAIL_PATTERN.test(email)) {
      setError(true);
      setAcknowledged(false);
      return;
    }

    setError(false);
    setAcknowledged(true);
  }

  return (
    <form
      className="mx-auto mt-[32px] max-w-[500px] text-left"
      noValidate
      onSubmit={onSubmit}
    >
      <label
        className="mb-[9px] block font-meta text-[17px] tracking-[0.12em] text-cream-dim uppercase"
        htmlFor={inputId}
      >
        {mailingListContent.label}
      </label>
      <div className="flex flex-wrap gap-[10px]">
        <input
          aria-describedby={error ? errorId : undefined}
          aria-invalid={error || undefined}
          className="h-[56px] min-w-[220px] flex-1 border border-signal-teal bg-cream px-[16px] text-[17px] text-ink"
          id={inputId}
          onChange={(event) => {
            setEmail(event.target.value);
            setError(false);
            setAcknowledged(false);
          }}
          placeholder={mailingListContent.placeholder}
          type="email"
          value={email}
        />
        <button
          className="h-[56px] cursor-pointer border border-cream bg-cream px-[30px] text-[16px] font-semibold text-amp-black transition-colors duration-200 hover:bg-sleeve"
          type="submit"
        >
          {mailingListContent.submitLabel}
        </button>
      </div>

      {error ? (
        <p
          className="mt-[12px] text-[16px] text-form-error"
          id={errorId}
          role="alert"
        >
          <span aria-hidden="true">⚠ </span>
          Enter a valid email address.
        </p>
      ) : null}

      {acknowledged ? (
        <p
          className="mt-[14px] border border-signal-teal p-[16px] text-[16px] leading-[1.6]"
          role="status"
        >
          Prototype only — the mailing list is not connected yet, so nothing was
          sent and your address has not been stored.
        </p>
      ) : null}

      <p className="mt-[14px] text-[16px] text-cream-mute">
        {mailingListContent.privacyNote}
      </p>
    </form>
  );
}
