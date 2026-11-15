import Link from "next/link";

export default function NotFound() {
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold">Хуудас олдсонгүй</h1>
      <p className="text-stone-700">Ийм төсөл манай өгөгдөлд алга.</p>
      <Link href="/" className="text-sky-800 underline">
        Бүх төсөл рүү буцах
      </Link>
    </div>
  );
}
