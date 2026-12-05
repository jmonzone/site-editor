"use client";

import { useState, type FormEvent, type ReactNode } from "react";

/**
 * A form that's laid out but not connected to anything yet (a template).
 * Submitting shows `notice` instead of sending. Swap this for a real handler, e.g. Formspree or Resend.
 */
export default function NotConnectedForm({
  className,
  notice,
  children,
  label,
}: {
  className?: string;
  notice: ReactNode;
  children: ReactNode;
  label: string;
}) {
  const [sent, setSent] = useState(false);
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSent(true);
  };
  return (
    <form className={className} onSubmit={onSubmit} aria-label={label} noValidate={false}>
      {children}
      <p className="t-form-notice" role="status">
        {sent ? notice : null}
      </p>
    </form>
  );
}
