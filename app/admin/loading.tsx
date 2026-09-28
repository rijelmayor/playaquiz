export default function AdminLoading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 px-6">
      <div className="flex flex-col items-center gap-4">
        <div
          className="h-10 w-10 animate-spin rounded-full border-[3px] border-indigo-200 border-t-indigo-600"
          role="status"
          aria-label="Loading"
        />
        <p className="text-sm font-medium text-gray-600">Loading Admin portal…</p>
      </div>
    </div>
  );
}
