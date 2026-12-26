import { MatchCentreClient } from "../../../components/MatchCentreClient";

export default async function MatchCentrePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MatchCentreClient matchId={id} />;
}
