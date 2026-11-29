import { redirect } from "next/navigation";
import { PageContainer } from "@/components/PageContainer";
import { getCurrentSheet } from "@/lib/training";

/** Opens the current week of the programme (read-only for the coach). */
export default async function ProgramPage() {
  const sheet = await getCurrentSheet();
  if (sheet) redirect(`/coach/program/${encodeURIComponent(sheet)}`);
  return (
    <PageContainer className="lg:pt-10">
      <h1 className="font-display mt-8 text-[56px] leading-none font-extrabold uppercase">Program</h1>
      <p className="text-muted mt-3 text-[17px]">Abdul hasn’t picked a current week yet.</p>
    </PageContainer>
  );
}
