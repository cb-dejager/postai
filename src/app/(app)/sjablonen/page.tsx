import { TemplatesLibrary } from "@/components/templates/templates-library";

export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ profileId?: string }>;
}) {
  const params = await searchParams;
  return <TemplatesLibrary initialProfileId={params.profileId} />;
}
