import { PageContainer } from "@/components/PageContainer";

/** Stand-in for screens built in later phases. */
export function Placeholder({ title, note }: { title: string; note: string }) {
  return (
    <PageContainer>
      <h1 className="font-display mt-8 text-[56px] leading-none font-extrabold uppercase">
        {title}
      </h1>
      <p className="text-muted mt-3 text-[15px]">{note}</p>
    </PageContainer>
  );
}
