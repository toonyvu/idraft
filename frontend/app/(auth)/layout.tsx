export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-page-gradient px-6 py-12 text-stone-200">
      <p className="mb-6 text-sm uppercase tracking-[0.4em] text-stone-500">
        Ban · Pick Manager
      </p>
      <div className="w-full max-w-md">{children}</div>
    </main>
  );
}
