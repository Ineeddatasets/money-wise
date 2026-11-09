"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef } from "react";
import { CircleCheck, CircleX, TriangleAlert } from "lucide-react";
import type { ActionState } from "@/lib/forms";
import { buttonClass, cn } from "./ui";

const PendingContext = createContext(false);

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/**
 * A form wired to a server action. Unlike a bare <form action>, it keeps what the
 * user typed when validation fails, and only clears the fields after a success.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = true,
  onSuccess,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state?.ok) return;
    if (resetOnSuccess) ref.current?.reset();
    onSuccess?.();
    // Only react to a new result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form
      ref={ref}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
    >
      <PendingContext.Provider value={pending}>{children}</PendingContext.Provider>
      <FormMessage state={state} />
    </form>
  );
}

export function SubmitButton({
  children,
  pendingText,
  variant = "primary",
  className,
}: {
  children: React.ReactNode;
  pendingText?: string;
  variant?: keyof typeof buttonClass;
  className?: string;
}) {
  const pending = useContext(PendingContext);
  return (
    <button type="submit" disabled={pending} className={cn(buttonClass[variant], className)}>
      {pending && pendingText ? pendingText : children}
    </button>
  );
}

export function FormMessage({ state }: { state: ActionState }) {
  if (!state) return null;
  return (
    <div className="mt-3 space-y-2 text-sm" aria-live="polite">
      {state.error && (
        <p className="flex items-start gap-2 rounded-xl bg-critical-soft px-3.5 py-2.5 text-critical-text">
          <CircleX className="mt-0.5 size-4 shrink-0" aria-hidden /> {state.error}
        </p>
      )}
      {state.message && (
        <p className="flex items-start gap-2 rounded-xl bg-good-soft px-3.5 py-2.5 text-good-text">
          <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden /> {state.message}
        </p>
      )}
      {state.notice && (
        <p className="flex items-start gap-2 rounded-xl bg-warning-soft px-3.5 py-2.5 text-warning-text">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {state.notice}
        </p>
      )}
    </div>
  );
}

/** A button for a destructive server action, with a confirmation prompt. */
export function ConfirmButton({
  action,
  fields,
  confirmText,
  children,
  className,
  title,
}: {
  action: (fd: FormData) => Promise<void>;
  fields: Record<string, string>;
  confirmText: string;
  children: React.ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(confirmText)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button type="submit" className={className ?? buttonClass.danger} title={title} aria-label={title}>
        {children}
      </button>
    </form>
  );
}
