"use client";

import { Button } from "@/components/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="grid justify-items-start gap-3">
      <h1 className="m-0 text-h2">Өгөгдөл ачаалахад алдаа гарлаа</h1>
      <p className="m-0">Түр хүлээгээд дахин оролдоно уу.</p>
      <Button onClick={reset}>Дахин оролдох</Button>
    </div>
  );
}
