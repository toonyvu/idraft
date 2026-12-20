import DraftControl from "@/components/[draft]/DraftControl";

type Params = {
  id: string;
  matchId: string;
  gameId: string;
};

export default async function Page({ params }: { params: Promise<Params> }) {
  const { id, matchId, gameId } = await params;

  return (
    <DraftControl
      tournamentId={Number(id)}
      matchId={Number(matchId)}
      gameId={Number(gameId)}
    />
  );
}
