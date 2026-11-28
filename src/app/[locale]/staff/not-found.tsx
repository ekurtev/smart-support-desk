import Link from "next/link";
import { staffBg } from "@/i18n/dictionaries/staff-bg";

export default function StaffNotFound() {
  return (
    <div className="max-w-xl">
      <h1 className="text-3xl font-bold tracking-tight">{staffBg.notFound.h1}</h1>
      <p className="mt-6">
        <Link href="/bg/staff" className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">
          {staffBg.notFound.back}
        </Link>
      </p>
    </div>
  );
}
