import type { Metadata } from "next";
import { Download, Trash, Undo2 } from "lucide-react";
import { db } from "@/lib/db";
import { removeCategory, restoreCategory } from "@/app/actions/settings";
import { AI_MODEL, aiEnabled } from "@/lib/ai/client";
import { loadPageUser } from "@/lib/page";
import { Card, CardHeader, PageHeader, buttonClass } from "@/components/ui";
import { ConfirmButton } from "@/components/action-form";
import { AddCategoryForm, ProfileForm } from "@/components/settings-forms";
import { ThemeToggle } from "@/components/theme-toggle";
import { CategoryIcon } from "@/components/category-icon";
import { AvatarUploader } from "@/components/avatar-uploader";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user } = await loadPageUser();
  const categories = await db.category.findMany({
    where: { userId: user.id },
    include: { _count: { select: { transactions: true } } },
    orderBy: [{ archived: "asc" }, { type: "desc" }, { name: "asc" }],
  });
  const active = categories.filter((c) => !c.archived);
  const archived = categories.filter((c) => c.archived);
  const ai = aiEnabled();

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Settings" />

      <Card>
        <CardHeader title="Profile" subtitle={user.email} />
        <div className="mb-6 border-b border-line pb-6">
          <AvatarUploader name={user.name} src={user.avatarUrl} />
        </div>
        <ProfileForm name={user.name} currency={user.currency} timezone={user.timezone} />
      </Card>

      <Card>
        <CardHeader title="Categories" subtitle="Unused categories are deleted; used ones are archived so your history stays intact." />
        {(["expense", "income"] as const).map((type) => (
          <div key={type} className="mb-5">
            <h3 className="mb-3 text-sm font-medium text-ink-2">{type === "expense" ? "Expenses" : "Income"}</h3>
            <ul className="flex flex-wrap gap-2">
              {active
                .filter((c) => c.type === type)
                .map((c) => (
                  <li key={c.id} className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-1 text-sm text-ink shadow-card">
                    <CategoryIcon name={c.name} emoji={c.icon} size="sm" className="rounded-full" />
                    {c.name}
                    <ConfirmButton
                      action={removeCategory}
                      fields={{ id: c.id }}
                      confirmText={
                        c._count.transactions
                          ? `Archive “${c.name}”? Its ${c._count.transactions} transactions stay in your history.`
                          : `Delete “${c.name}”?`
                      }
                      title={`Remove ${c.name}`}
                      className="rounded-full p-1.5 text-muted hover:bg-critical-soft hover:text-critical-text"
                    >
                      <Trash className="size-3.5" />
                    </ConfirmButton>
                  </li>
                ))}
            </ul>
          </div>
        ))}
        <AddCategoryForm />
        {archived.length > 0 && (
          <div className="mt-5 border-t border-line pt-4">
            <h3 className="mb-3 text-sm font-medium text-ink-2">Archived</h3>
            <ul className="flex flex-wrap gap-2">
              {archived.map((c) => (
                <li key={c.id}>
                  <form action={restoreCategory}>
                    <input type="hidden" name="id" value={c.id} />
                    <button type="submit" className="flex items-center gap-1.5 rounded-full border border-dashed border-line px-3 py-1 text-sm text-ink-2 hover:text-ink">
                      {c.name} <Undo2 className="size-3.5" aria-label="Restore" />
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <div className="grid gap-6 sm:grid-cols-2">
        <Card>
          <CardHeader title="Appearance" />
          <ThemeToggle />
        </Card>
        <Card>
          <CardHeader title="Export" subtitle="All transactions as a spreadsheet-friendly CSV." />
          <a href="/api/export" className={buttonClass.secondary}>
            <Download className="size-4" aria-hidden /> Download CSV
          </a>
        </Card>
      </div>

      <Card>
        <CardHeader title="Coach" />
        <p className="text-sm text-ink-2">
          {ai ? (
            <>
              On, using <code className="rounded bg-surface-2 px-1 py-0.5 text-xs">{AI_MODEL}</code>. Your monthly summaries and chat questions
              are sent to Anthropic&apos;s API to write answers.
            </>
          ) : (
            <>
              Free mode. Reports, quick add and the coach chat run on Money Wise&apos;s own rules, with no AI and no cost. Adding an
              ANTHROPIC_API_KEY to .env (optional, paid) turns on AI-written reports, free-form chat and AI categorization.
            </>
          )}
        </p>
      </Card>
    </div>
  );
}
