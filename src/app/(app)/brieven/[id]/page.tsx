import { LetterDetail } from "@/components/letters/letter-detail";

export default async function LetterPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ profileId?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return <LetterDetail id={id} initialProfileId={query.profileId} />;
}
