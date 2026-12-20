export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm">
        <div className="mb-10 text-center">
          <div className="font-serif text-4xl tracking-[0.12em]">
            FINAL <span className="text-gold">TOUCH</span>
          </div>
          <div className="eyebrow mt-2">Persönlicher Stylist</div>
        </div>
        <div className="rounded-xl border border-line bg-panel/80 p-7 backdrop-blur">
          <h1 className="font-serif text-2xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-mute">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </main>
  );
}

export function ErrorText({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return <p className="mt-3 text-sm text-bad">{children}</p>;
}
