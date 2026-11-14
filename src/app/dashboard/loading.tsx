export default function DashboardLoading() {
  return (
    <div
      role="status"
      aria-label="Loading tasks"
      className="flex flex-1 flex-col"
    >
      <span className="sr-only">Loading tasks…</span>
      <div className="h-24 animate-pulse border-b border-border motion-reduce:animate-none">
        <div className="h-3 w-36 bg-muted" />
        <div className="mt-5 h-9 w-56 bg-muted" />
      </div>
      <div className="grid flex-1 place-items-center">
        <div className="h-48 w-full max-w-md animate-pulse border border-border bg-card motion-reduce:animate-none" />
      </div>
    </div>
  );
}
