"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold">Өгөгдөл ачаалахад алдаа гарлаа</h1>
      <p className="text-stone-700">Түр хүлээгээд дахин оролдоно уу.</p>
      <button type="button" onClick={reset} className="rounded border border-stone-300 bg-white px-3 py-1.5 text-sm">
        Дахин оролдох
      </button>
    </div>
  );
}
