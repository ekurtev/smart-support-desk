import { signOut } from "@/app/[locale]/staff/actions";

export function SignOutButton({ label }: { label: string }) {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border-2 border-brand px-4 font-semibold text-brand hover:bg-blue-50"
      >
        {label}
      </button>
    </form>
  );
}
