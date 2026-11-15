"use client";

/**
 * Shown when the root layout itself fails (it reads the import date, so this
 * is what a visitor sees when the database is unreachable or DATABASE_URL is
 * missing). Replaces the whole document, so it brings its own html and body.
 * The cause is in the server log, under the digest shown here.
 */
import "./globals.css";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="mn">
      <body className="min-h-screen font-sans antialiased">
        <title>Алдаа · Tenderly</title>
        <main className="mx-auto max-w-3xl space-y-3 px-4 py-10">
          <p className="text-lg font-semibold">Tenderly</p>
          <h1 className="text-xl font-semibold">Өгөгдөл ачаалахад алдаа гарлаа</h1>
          <p className="text-stone-700">Сайт өгөгдлийн сантай холбогдож чадсангүй. Түр хүлээгээд дахин оролдоно уу.</p>
          <button type="button" onClick={reset} className="rounded border border-stone-300 bg-white px-3 py-1.5 text-sm">
            Дахин оролдох
          </button>
          {error.digest ? <p className="text-xs text-stone-500">Алдааны код: {error.digest}</p> : null}
        </main>
      </body>
    </html>
  );
}
