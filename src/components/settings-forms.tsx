"use client";

import { addCategory, updateProfile } from "@/app/actions/settings";
import { CURRENCIES } from "@/lib/money";
import { ActionForm, SubmitButton } from "./action-form";
import { Label, cn, inputClass } from "./ui";

const TIMEZONES = [
  "Asia/Manila",
  "Asia/Singapore",
  "Asia/Kuala_Lumpur",
  "Asia/Jakarta",
  "Asia/Hong_Kong",
  "Asia/Tokyo",
  "Asia/Dubai",
  "Australia/Sydney",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "UTC",
];

export function ProfileForm({ name, currency, timezone }: { name: string; currency: string; timezone: string }) {
  const zones = TIMEZONES.includes(timezone) ? TIMEZONES : [timezone, ...TIMEZONES];
  return (
    <ActionForm action={updateProfile} resetOnSuccess={false} className="space-y-4">
      <div>
        <Label htmlFor="profile-name">Name</Label>
        <input id="profile-name" name="name" required maxLength={60} defaultValue={name} className={inputClass} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="profile-currency">Currency</Label>
          <select id="profile-currency" name="currency" defaultValue={currency} className={inputClass}>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="profile-tz">Timezone</Label>
          <select id="profile-tz" name="timezone" defaultValue={timezone} className={inputClass}>
            {zones.map((z) => (
              <option key={z} value={z}>
                {z.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className="text-xs text-muted">Changing currency changes how amounts are shown; it doesn&apos;t convert them.</p>
      <SubmitButton pendingText="Saving…">Save profile</SubmitButton>
    </ActionForm>
  );
}

export function AddCategoryForm() {
  return (
    <ActionForm action={addCategory} className="flex flex-wrap items-end gap-2">
      <div className="w-16">
        <Label htmlFor="cat-icon">Icon</Label>
        <input id="cat-icon" name="icon" defaultValue="🏷️" maxLength={4} className={cn(inputClass, "text-center")} />
      </div>
      <div className="min-w-36 flex-1">
        <Label htmlFor="cat-name">Name</Label>
        <input id="cat-name" name="name" required maxLength={40} placeholder="Pets" className={inputClass} />
      </div>
      <div>
        <Label htmlFor="cat-type">Type</Label>
        <select id="cat-type" name="type" defaultValue="expense" className={inputClass}>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
      </div>
      <SubmitButton pendingText="Adding…">Add</SubmitButton>
    </ActionForm>
  );
}
