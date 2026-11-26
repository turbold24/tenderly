import { Link } from "@/components/link";

export default function ArticleNotFound() {
  return (
    <div className="grid justify-items-start gap-3">
      <h1 className="m-0 text-h2">Нийтлэл олдсонгүй</h1>
      <p className="m-0">Ийм хаягтай нийтлэл алга.</p>
      <Link href="/niitlel" block>
        Бүх нийтлэл рүү буцах
      </Link>
    </div>
  );
}
