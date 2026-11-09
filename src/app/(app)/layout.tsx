import { requireUser } from "@/lib/auth";
import { AppNav } from "@/components/app-nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <AppNav userName={user.name} email={user.email} avatarUrl={user.avatarUrl} />
      <main className="min-w-0 flex-1 px-4 pb-16 pt-6 sm:px-6 lg:py-10 lg:pl-6 lg:pr-10">
        <div className="mx-auto max-w-[1180px]">{children}</div>
      </main>
    </div>
  );
}
