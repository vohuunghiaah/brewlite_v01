import Link from "next/link";

export default function OrderStatusLink({ id, status }: { id: number; status: string }) {
  if (!["PAID", "PREPARING", "READY"].includes(status)) return null;
  return <Link href={`/store?order=${id}`} className="inline-flex min-h-11 items-center font-semibold text-[#503528] underline">
    Chuyển trạng thái đơn #{id}
  </Link>;
}
