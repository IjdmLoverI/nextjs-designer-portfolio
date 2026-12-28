"use server";

import { headers } from "next/headers";
import { Resend } from "resend";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(100, "Please keep the name under 100 characters."),
  email: z.email("Please enter a valid email address."),
  message: z
    .string()
    .trim()
    .min(20, "A couple of sentences about the project, please (20+ characters).")
    .max(4000, "Please keep the message under 4000 characters."),
  company: z.string().max(0).optional(),
});

export type ContactState = {
  status: "idle" | "error" | "sent" | "demo";
  errors?: Partial<Record<"name" | "email" | "message", string>>;
  values?: { name: string; email: string; message: string };
  message?: string;
};

// A small in-memory limit so a public demo cannot be used to send a flood of mail:
// 5 messages per address per 10 minutes, 100 per hour for the whole site.
const hits = new Map<string, number[]>();
const all: number[] = [];

function tooMany(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 10 * 60_000);
  while (all.length && now - all[0] > 3_600_000) all.shift();
  if (recent.length >= 5 || all.length >= 100) return true;
  recent.push(now);
  all.push(now);
  hits.set(key, recent);
  if (hits.size > 1000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= 10 * 60_000)) hits.delete(k);
  }
  return false;
}

export async function sendMessage(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const values = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    message: String(formData.get("message") ?? ""),
  };
  const parsed = schema.safeParse({ ...values, company: String(formData.get("company") ?? "") });

  if (!parsed.success) {
    const errors: ContactState["errors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if ((field === "name" || field === "email" || field === "message") && !errors[field]) {
        errors[field] = issue.message;
      }
    }
    if (Object.keys(errors).length === 0) return { status: "sent" };
    return { status: "error", errors, values };
  }

  const forwarded = (await headers()).get("x-forwarded-for") ?? "local";
  if (tooMany(forwarded.split(",")[0].trim())) {
    return { status: "error", values, message: "Too many messages from this address. Please try again in a few minutes." };
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!apiKey || !to) {
    if (apiKey || to) {
      console.error("Contact mail is off: set both RESEND_API_KEY and CONTACT_TO_EMAIL.");
    }
    return {
      status: "demo",
      message: "Thanks! This is a demo site, so the message was checked but not sent anywhere.",
    };
  }

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: process.env.CONTACT_FROM_EMAIL ?? "Portfolio <onboarding@resend.dev>",
    to,
    replyTo: parsed.data.email,
    subject: `New project enquiry from ${parsed.data.name}`,
    text: `${parsed.data.message}\n\n${parsed.data.name} <${parsed.data.email}>`,
  });

  if (error) {
    return { status: "error", values, message: "The message could not be sent. Please try again in a minute." };
  }
  return { status: "sent", message: "Thanks! I'll reply within one working day." };
}
