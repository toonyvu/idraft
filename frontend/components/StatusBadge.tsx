import type { TournamentStatus } from "@/types/types";

const statusStyles: Record<
  TournamentStatus,
  { label: string; className: string }
> = {
  created: {
    label: "Not started",
    className: "border-stone-600 text-stone-400",
  },
  in_progress: {
    label: "In progress",
    className: "border-blood bg-blood text-white",
  },
  completed: {
    label: "Completed",
    className: "border-stone-700 bg-stone-800 text-stone-300",
  },
};

export default function StatusBadge({ status }: { status: TournamentStatus }) {
  const style = statusStyles[status] ?? statusStyles.created;

  return (
    <span
      className={`shrink-0 border px-2 py-0.5 text-xs uppercase tracking-widest ${style.className}`}
    >
      {style.label}
    </span>
  );
}
