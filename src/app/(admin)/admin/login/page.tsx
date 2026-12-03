import { LoginForm } from "@/features/admin/LoginForm";

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col justify-between bg-[#0B1F3A] px-8 py-10 text-white md:w-[42%] md:px-12 md:py-14">
        <div>
          <p className="font-display text-sm font-semibold tracking-[0.2em] text-white/70">GS</p>
          <h1 className="mt-6 font-display text-4xl font-semibold tracking-tight md:text-5xl">Grand Sure</h1>
          <p className="mt-3 max-w-sm text-base text-white/70">Godown &amp; invoices</p>
        </div>
        <p className="mt-10 hidden text-sm text-white/50 md:block">Internal ops console</p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-6 py-12 md:px-12">
        <div className="w-full max-w-sm">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">Sign in</h2>
          <p className="mt-1 text-sm text-[#737373]">Use your staff email and password.</p>
          <div className="mt-8">
            <LoginForm />
          </div>
        </div>
      </main>
    </div>
  );
}
