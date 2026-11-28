import { PageContainer } from "@/components/PageContainer";
import { LogOutButton } from "@/components/LogOutButton";
import { createClient } from "@/lib/supabase/server";
import { InviteCoachForm } from "./InviteCoachForm";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: coaches } = await supabase
    .from("profiles")
    .select("id, name")
    .eq("role", "coach")
    .order("created_at");

  return (
    <PageContainer>
      <h1 className="font-display mt-8 text-[56px] leading-none font-extrabold uppercase">
        Settings
      </h1>

      <section className="mt-10">
        <h2 className="text-[17px] font-semibold">Coach</h2>
        {coaches && coaches.length > 0 ? (
          <ul className="mt-2">
            {coaches.map((c) => (
              <li key={c.id} className="border-line border-b py-3 text-[15px]">
                {c.name ?? "Coach"}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted mt-2 text-[15px]">No coach yet.</p>
        )}
        <InviteCoachForm />
      </section>

      <section className="border-line mt-10 border-t pt-6">
        <LogOutButton />
      </section>
    </PageContainer>
  );
}
