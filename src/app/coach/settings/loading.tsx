import { PageContainer } from "@/components/PageContainer";

/** Shown at once when Settings opens. */
export default function SettingsLoading() {
  return (
    <PageContainer>
      <div role="status" aria-busy="true" aria-label="Loading settings">
        <span className="skeleton mt-6 block h-14 w-48" />
        {[0, 1, 2].map((i) => (
          <span key={i} className="skeleton mt-6 block h-12 w-full rounded-xl" />
        ))}
      </div>
    </PageContainer>
  );
}
