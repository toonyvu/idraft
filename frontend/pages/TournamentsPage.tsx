import Link from "next/link";
import TournamentList from "@/components/[tournament]/TournamentList";

export default function TournamentsPage() {
  return (
    <div>
      <div className="mx-auto max-w-6xl px-6 py-10">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-blood pb-6">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-stone-500">
              Manage
            </p>
            <h1 className="text-4xl font-semibold tracking-wide text-stone-100">
              Tournaments
            </h1>
          </div>

          <Link
            href="/tournaments/new"
            className="border-2 border-blood px-5 py-2 text-lg font-semibold text-blood transition-colors duration-100 hover:bg-blood hover:text-white"
          >
            + New Tournament
          </Link>
        </header>

        <TournamentList />
      </div>
    </div>
  );
}
