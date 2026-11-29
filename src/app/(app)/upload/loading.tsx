import { PageContainer } from "@/components/PageContainer";

/** Shown at once when Upload opens, shaped like the screen. */
export default function UploadLoading() {
  return (
    <PageContainer>
      <div role="status" aria-busy="true" aria-label="Loading upload">
        <div className="mt-2 flex items-center justify-between">
          <span className="skeleton block h-14 w-44" />
          <span className="skeleton block size-8 rounded-full" />
        </div>
        <div className="border-line mt-6 flex gap-8 border-b pb-3">
          {[0, 1, 2].map((i) => (
            <span key={i} className="skeleton block h-6 w-14" />
          ))}
        </div>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="border-line flex min-h-16 items-center gap-4 border-b py-3 last:border-b-0">
            <span className="skeleton block size-6 rounded-full" />
            <span className="skeleton block h-4 flex-1" />
            <span className="skeleton block h-5 w-20" />
          </div>
        ))}
        <span className="skeleton mt-6 block h-[52px] rounded-xl" />
        <div className="mt-8 grid grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <span key={i} className="skeleton block h-16 rounded-xl" />
          ))}
        </div>
      </div>
    </PageContainer>
  );
}
