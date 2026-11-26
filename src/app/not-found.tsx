import { Link } from "@/components/link";

export default function NotFound() {
  return (
    <div className="grid justify-items-start gap-3">
      <h1 className="m-0 text-h2">Хуудас олдсонгүй</h1>
      <p className="m-0">Ийм төсөл манай өгөгдөлд алга.</p>
      <Link href="/tusul" block>
        Бүх төсөл рүү буцах
      </Link>
    </div>
  );
}
