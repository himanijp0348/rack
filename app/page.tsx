import Link from 'next/link';

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <h1 className="text-4xl font-semibold tracking-tight text-rack-text sm:text-5xl">
        Rack
      </h1>
      <p className="mt-3 text-base text-rack-muted sm:text-lg">
        Your digital wardrobe.
      </p>
      {/* Temporary dev link — will be replaced with a real landing page later */}
      <Link
        href="/dashboard"
        className="mt-8 rounded-[10px] bg-rack-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
      >
        Open App →
      </Link>
    </main>
  );
}



