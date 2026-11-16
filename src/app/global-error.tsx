"use client";

/**
 * Shown when the root layout itself fails (it reads the import date, so this
 * is what a visitor sees when the database is unreachable or DATABASE_URL is
 * missing). Replaces the whole document, so it brings its own html and body.
 * The cause is in the server log, under the digest shown here.
 */
import { Button } from "@/components/button";
import { Logo } from "@/components/logo";
import "./globals.css";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="mn">
      <body className="min-h-screen font-sans antialiased">
        <title>Алдаа · Tenderly</title>
        <main className="mx-auto grid max-w-page justify-items-start gap-3 px-4 py-10 sm:px-6">
          <Logo label="Tenderly" />
          <h1 className="m-0 text-h2">Өгөгдөл ачаалахад алдаа гарлаа</h1>
          <p className="m-0">Сайт өгөгдлийн сантай холбогдож чадсангүй. Түр хүлээгээд дахин оролдоно уу.</p>
          <Button onClick={reset}>Дахин оролдох</Button>
          {error.digest ? <p className="m-0 text-small text-fg-muted">Алдааны код: {error.digest}</p> : null}
        </main>
      </body>
    </html>
  );
}
