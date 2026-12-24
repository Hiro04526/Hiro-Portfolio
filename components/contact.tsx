"use client";

import { useState } from "react";
import emailjs from "@emailjs/browser";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { site } from "@/lib/data";
import { confetti } from "@/lib/confetti";
import { Reveal } from "@/components/reveal";

// EmailJS IDs are public by design. They default to the values from the original site,
// and can be overridden with NEXT_PUBLIC_EMAILJS_* env vars.
const SERVICE_ID = process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID ?? "service_g1cf6qh";
const TEMPLATE_ID = process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID ?? "template_wo6jkij";
const PUBLIC_KEY = process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY ?? "8c9fW_NlFQbP3Oz2F";

type Fields = { name: string; email: string; message: string };
type Errors = Partial<Record<keyof Fields, string>>;

const inputClass =
  "mt-1.5 w-full rounded-xl border border-line bg-bg px-4 py-3 text-base outline-none transition-colors placeholder:text-muted/60 focus:border-accent";

export function Contact() {
  const [values, setValues] = useState<Fields>({ name: "", email: "", message: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const validate = () => {
    const e: Errors = {};
    if (!values.name.trim()) e.name = "Please add your name.";
    if (!values.email.trim()) e.email = "Please add your email.";
    else if (!/\S+@\S+\.\S+/.test(values.email)) e.email = "That email doesn't look right.";
    if (!values.message.trim()) e.message = "Write a short message.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name as keyof Fields]) setErrors((x) => ({ ...x, [name]: undefined }));
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setStatus("sending");
    try {
      await emailjs.send(
        SERVICE_ID,
        TEMPLATE_ID,
        { ...values, time: new Date().toLocaleString() },
        PUBLIC_KEY
      );
      setStatus("sent");
      confetti();
      setValues({ name: "", email: "", message: "" });
    } catch (err) {
      const e = err as { status?: number; text?: string };
      console.error("EmailJS error:", e?.status, e?.text ?? err);
      setStatus("error");
    }
  };

  return (
    <section id="contact" className="section border-t border-line bg-surface/60 backdrop-blur-sm">
      <div className="container grid gap-12 md:grid-cols-12 md:gap-16">
        <Reveal className="md:col-span-5">
          <p className="eyebrow mb-3">04 — Contact</p>
          <h2 className="font-display text-4xl font-semibold tracking-tight md:text-5xl">
            Let&apos;s build something.
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-muted">
            I&apos;m looking for my first full-time software role. If you have an opening, a project, or just a question,
            send me a note — I usually reply within a day or two.
          </p>
          {site.socials.email && (
            <a
              href={`mailto:${site.socials.email}`}
              className="mt-6 inline-block font-mono text-sm text-accent underline-offset-4 hover:underline"
            >
              {site.socials.email}
            </a>
          )}
        </Reveal>

        <Reveal delay={0.1} className="md:col-span-7">
          {status === "sent" ? (
            <div role="status" className="rounded-2xl border border-line bg-bg p-10 text-center">
              <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-accent" aria-hidden />
              <h3 className="font-display text-2xl font-semibold">Message sent. Nice!</h3>
              <p className="mt-2 text-muted">Thanks for reaching out. I&apos;ll get back to you soon.</p>
              <button type="button" onClick={() => setStatus("idle")} className="btn-ghost mt-6">
                Send another
              </button>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="rounded-2xl border border-line bg-bg p-6 sm:p-8">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className="text-sm font-medium">
                    Name
                  </label>
                  <input
                    id="name"
                    name="name"
                    autoComplete="name"
                    value={values.name}
                    onChange={onChange}
                    aria-invalid={!!errors.name}
                    aria-describedby={errors.name ? "name-error" : undefined}
                    className={inputClass}
                  />
                  {errors.name && (
                    <p id="name-error" className="mt-1.5 text-sm text-red-500">
                      {errors.name}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="email" className="text-sm font-medium">
                    Email
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={values.email}
                    onChange={onChange}
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? "email-error" : undefined}
                    className={inputClass}
                  />
                  {errors.email && (
                    <p id="email-error" className="mt-1.5 text-sm text-red-500">
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5">
                <label htmlFor="message" className="text-sm font-medium">
                  Message
                </label>
                <textarea
                  id="message"
                  name="message"
                  rows={5}
                  value={values.message}
                  onChange={onChange}
                  aria-invalid={!!errors.message}
                  aria-describedby={errors.message ? "message-error" : undefined}
                  className={`${inputClass} resize-y`}
                />
                {errors.message && (
                  <p id="message-error" className="mt-1.5 text-sm text-red-500">
                    {errors.message}
                  </p>
                )}
              </div>

              {status === "error" && (
                <p role="alert" className="mt-5 text-sm text-red-500">
                  Something went wrong sending that. Please try again
                  {site.socials.email ? `, email me at ${site.socials.email}` : ""}
                  {site.socials.linkedin && (
                    <>
                      {" "}or message me on{" "}
                      <a href={site.socials.linkedin} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                        LinkedIn
                      </a>
                    </>
                  )}
                  .
                </p>
              )}

              <button type="submit" disabled={status === "sending"} className="btn-primary mt-6 w-full sm:w-auto disabled:opacity-60">
                {status === "sending" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Sending…
                  </>
                ) : (
                  <>
                    Send message <Send className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </Reveal>
      </div>
    </section>
  );
}
