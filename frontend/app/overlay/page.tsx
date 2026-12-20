import OverlayPage from "@/pages/OverlayPage";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ halfId?: string }>;
}) {
  const { halfId } = await searchParams;
  const id = Number(halfId);

  return <OverlayPage halfId={Number.isInteger(id) && id > 0 ? id : null} />;
}
