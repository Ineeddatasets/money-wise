import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { db } from "@/lib/db";
import { isTxType } from "@/lib/categories";
import { toISODate } from "@/lib/dates";
import { toMajor } from "@/lib/money";
import { loadPageUser } from "@/lib/page";
import { Card, PageHeader, buttonClass } from "@/components/ui";
import { TransactionForm } from "@/components/transaction-form";

export const metadata: Metadata = { title: "Edit transaction" };

export default async function EditTransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, today } = await loadPageUser();
  const { id } = await params;
  const tx = await db.transaction.findFirst({ where: { id, userId: user.id } });
  if (!tx || !isTxType(tx.type)) notFound();
  const categories = await db.category.findMany({
    where: { userId: user.id, OR: [{ archived: false }, { id: tx.categoryId }] },
    orderBy: { name: "asc" },
  });

  return (
    <div className="max-w-xl">
      <Link href={`/transactions?month=${toISODate(tx.date).slice(0, 7)}`} className={`${buttonClass.ghost} mb-4 -ml-2`}>
        <ArrowLeft className="size-4" aria-hidden /> Back to transactions
      </Link>
      <PageHeader title="Edit transaction" />
      <Card>
        <TransactionForm
          categories={categories}
          today={today}
          initial={{
            id: tx.id,
            type: tx.type,
            amount: String(toMajor(tx.amount)),
            categoryId: tx.categoryId,
            date: toISODate(tx.date),
            note: tx.note,
          }}
        />
      </Card>
    </div>
  );
}
