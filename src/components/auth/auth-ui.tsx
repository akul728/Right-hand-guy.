"use client";

import * as React from "react";
import Link from "next/link";
import { useActionState } from "react";
import { Eye, EyeOff, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import type { ActionState } from "@/lib/actions/auth";

const initialState: ActionState = { ok: false };

export function AuthHeader({ title, subtitle }: { title: string; subtitle?: React.ReactNode }) {
  return (
    <div className="mb-7">
      <Link href="/" className="mb-8 inline-flex items-center gap-2 text-base font-semibold text-fg lg:hidden">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white">
          <Sparkles className="h-4 w-4" />
        </span>
        JEE Study OS
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{title}</h1>
      {subtitle ? <p className="mt-2 text-sm text-fg-muted">{subtitle}</p> : null}
    </div>
  );
}

export function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = React.useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className="pr-11" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-lg text-fg-subtle hover:text-fg"
        aria-label={visible ? "Hide password" : "Show password"}
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
    >
      {message}
    </div>
  );
}

export function FormSuccess({ message, children }: { message?: string; children?: React.ReactNode }) {
  if (!message) return null;
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
      <p className="font-medium">{message}</p>
      {children}
    </div>
  );
}

export function AuthForm({
  action,
  submitLabel,
  children,
  footer,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  submitLabel: string;
  children: (state: ActionState) => React.ReactNode;
  footer?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormError message={state.error} />
      {children(state)}
      <Button type="submit" size="lg" fullWidth loading={pending}>
        {submitLabel}
      </Button>
      {footer}
    </form>
  );
}

export { Field, Input };
