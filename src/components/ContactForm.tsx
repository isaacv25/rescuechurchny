"use client";

import { useState, type FormEvent } from "react";
import { useT } from "@/lib/i18n/LocaleProvider";

type Status = "idle" | "loading" | "success" | "error";

// Web3Forms delivers submissions to the inbox tied to this access key
// (rescuechurchny@gmail.com). Web3Forms requires submissions to come from the
// visitor's browser (server-side proxying is blocked on the free plan), and
// the key is designed to be public, so it is a NEXT_PUBLIC_ variable that is
// inlined at build time. Docs: https://docs.web3forms.com
const WEB3FORMS_ENDPOINT = "https://api.web3forms.com/submit";
const ACCESS_KEY = process.env.NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY;

const LIMITS = { name: 100, email: 254, message: 5000 } as const;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ContactForm() {
  const t = useT();
  const [status, setStatus] = useState<Status>("idle");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);

    // Honeypot: real visitors never see or tick this box. Pretend success so
    // bots get no signal, and send nothing.
    if (data.get("botcheck")) {
      setStatus("success");
      return;
    }

    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();

    if (
      !name ||
      !message ||
      !EMAIL_PATTERN.test(email) ||
      name.length > LIMITS.name ||
      email.length > LIMITS.email ||
      message.length > LIMITS.message
    ) {
      setStatus("error");
      return;
    }

    if (!ACCESS_KEY) {
      console.error("[contact] NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY is not set; the message was not sent.");
      setStatus("error");
      return;
    }

    setStatus("loading");

    try {
      const res = await fetch(WEB3FORMS_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: ACCESS_KEY,
          subject: `New message from rescuechurchny.net: ${name}`,
          from_name: "Rescue Church NY Website",
          name,
          email,
          replyto: email,
          message,
          botcheck: false,
        }),
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean; message?: string } | null;

      if (!res.ok || !json?.success) {
        console.error("[contact] Web3Forms rejected the submission:", res.status, json?.message);
        setStatus("error");
        return;
      }

      setStatus("success");
      form.reset();
    } catch (err) {
      console.error("[contact] Network error sending contact message:", err);
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div className="rounded-2xl bg-cream p-8 text-center text-sm font-medium text-ink">{t.contact.formSuccess}</div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Honeypot for bots. Hidden from people and screen readers. */}
      <input
        type="checkbox"
        name="botcheck"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
        style={{ display: "none" }}
      />
      <div>
        <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-ink">
          {t.contact.formName}
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          maxLength={LIMITS.name}
          autoComplete="name"
          className="w-full rounded-xl border border-ink/10 bg-white px-4 py-3 text-sm text-ink focus:border-coral focus:outline-none"
        />
      </div>
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink">
          {t.contact.formEmail}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          maxLength={LIMITS.email}
          autoComplete="email"
          className="w-full rounded-xl border border-ink/10 bg-white px-4 py-3 text-sm text-ink focus:border-coral focus:outline-none"
        />
      </div>
      <div>
        <label htmlFor="message" className="mb-1.5 block text-sm font-medium text-ink">
          {t.contact.formMessage}
        </label>
        <textarea
          id="message"
          name="message"
          required
          maxLength={LIMITS.message}
          rows={5}
          className="w-full rounded-xl border border-ink/10 bg-white px-4 py-3 text-sm text-ink focus:border-coral focus:outline-none"
        />
      </div>

      {status === "error" ? (
        <p role="alert" className="rounded-xl bg-coral/10 px-4 py-3 text-sm font-medium text-coral-dark">
          {t.contact.formError}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={status === "loading"}
        aria-busy={status === "loading"}
        className="w-full rounded-full bg-coral px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-coral-dark disabled:opacity-60"
      >
        {status === "loading" ? "…" : t.contact.formSubmit}
      </button>
    </form>
  );
}
