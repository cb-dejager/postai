import { GeneratorTabs } from "@/components/generator/generator-tabs";

export default async function GeneratorPage({
  searchParams,
}: {
  searchParams: Promise<{ contact?: string; profileId?: string }>;
}) {
  const params = await searchParams;
  return <GeneratorTabs initialContactId={params.contact} initialProfileId={params.profileId} />;
}
