"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight, BookOpenText, Eye, FilePlus2, Search, ShieldCheck } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/messages";
import { useToast } from "@/components/ui/toast";
import { Badge, Button, Card, CountryBadge, Input, PageHeader, Select } from "@/components/ui";
import { CountryFlag } from "@/components/ui/flags";
import { DinA4PreviewModal } from "@/components/letters/din-a4-preview";
import { SenderSelect } from "@/components/profiles/sender-select";
import { useLetterLink } from "@/hooks/use-letter-link";
import { useSenderProfiles } from "@/hooks/use-sender-profiles";
import { api, describeError } from "@/lib/api-client";
import { formatLetterDate, slugify } from "@/lib/format";
import {
  LETTER_TEMPLATES,
  fillTemplate,
  type LetterTemplate,
  type TemplateCategory,
} from "@/lib/letters/templates";
import type { Country, LetterDto } from "@/lib/types";

const CATEGORY_LABEL: Record<TemplateCategory, MessageKey> = {
  tax: "tpl.cat.tax",
  cancel: "tpl.cat.cancel",
  benefits: "tpl.cat.benefits",
  pension: "tpl.cat.pension",
  traffic: "tpl.cat.traffic",
  crossborder: "tpl.cat.crossborder",
  legal: "tpl.cat.legal",
};

export function TemplatesLibrary({ initialProfileId }: { initialProfileId?: string }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const senders = useSenderProfiles(initialProfileId);
  const letterLink = useLetterLink(senders.selectedKey);

  const [query, setQuery] = useState("");
  const [country, setCountry] = useState<"all" | Country>("all");
  const [category, setCategory] = useState<"all" | TemplateCategory>("all");
  const [previewTemplate, setPreviewTemplate] = useState<LetterTemplate | null>(null);
  const [creatingId, setCreatingId] = useState<string | null>(null);

  const today = formatLetterDate();

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return LETTER_TEMPLATES.filter((template) => {
      if (country !== "all" && template.country !== country) return false;
      if (category !== "all" && template.category !== category) return false;
      if (!needle) return true;
      return [
        template.name.nl,
        template.name.de,
        template.description.nl,
        template.description.de,
        template.subject,
      ].some((value) => value.toLowerCase().includes(needle));
    });
  }, [query, country, category]);

  async function applyTemplate(template: LetterTemplate) {
    setCreatingId(template.id);
    try {
      const filled = fillTemplate(template, senders.activeProfile, today);
      const created = await api<LetterDto>("/api/letters", {
        method: "POST",
        json: {
          ...filled,
          senderProfileId: senders.profileId,
          title: template.name[locale],
          sourceKind: "none",
          status: "draft",
        },
      });
      toast.success(t("tpl.created"));
      router.push(letterLink(`/brieven/${created.id}`));
    } catch (error) {
      toast.error(describeError(error, t));
      setCreatingId(null);
    }
  }

  async function createBlank() {
    setCreatingId("blank");
    try {
      const created = await api<LetterDto>("/api/letters", {
        method: "POST",
        json: {
          title: t("letters.blankTitle"),
          senderProfileId: senders.profileId,
          body: `${t("letters.blankBody")}${senders.activeProfile.fullName || ""}`,
          sourceKind: "none",
          status: "draft",
        },
      });
      router.push(letterLink(`/brieven/${created.id}`));
    } catch (error) {
      toast.error(describeError(error, t));
      setCreatingId(null);
    }
  }

  const previewLetter = previewTemplate
    ? {
        sender: senders.sender,
        content: fillTemplate(previewTemplate, senders.activeProfile, today),
        date: today,
      }
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="DIN 5008"
        title={t("tpl.title")}
        description={t("tpl.subtitle")}
        actions={
          <Button
            variant="outline"
            loading={creatingId === "blank"}
            disabled={!senders.ready || (creatingId !== null && creatingId !== "blank")}
            onClick={createBlank}
            icon={<FilePlus2 className="h-4 w-4" aria-hidden="true" />}
          >
            {t("letters.newBlank")}
          </Button>
        }
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_auto_minmax(0,0.8fr)_minmax(0,1fr)] lg:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input
              className="pl-10"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("tpl.searchPlaceholder")}
              aria-label={t("common.search")}
            />
          </div>

          <div className="inline-flex w-fit rounded-full border border-line-strong bg-canvas p-0.5 text-xs font-semibold" role="group" aria-label={t("field.country")}>
            {(["all", "NL", "DE"] as const).map((code) => {
              const title = code === "all" ? t("common.all") : code === "NL" ? "Nederland" : "Deutschland";
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={country === code}
                  aria-label={title}
                  title={title}
                  onClick={() => setCountry(code)}
                  className={`inline-flex cursor-pointer items-center justify-center rounded-full px-3 py-1.5 transition ${
                    country === code ? "bg-graphite text-white shadow-xs" : "text-mute hover:text-ink"
                  }`}
                >
                  {code === "all" ? t("common.all") : <CountryFlag country={code} size="sm" />}
                </button>
              );
            })}
          </div>

          <Select
            aria-label={t("field.category")}
            value={category}
            onChange={(event) => setCategory(event.target.value as "all" | TemplateCategory)}
          >
            <option value="all">{t("common.all")}</option>
            {(Object.keys(CATEGORY_LABEL) as TemplateCategory[]).map((key) => (
              <option key={key} value={key}>
                {t(CATEGORY_LABEL[key])}
              </option>
            ))}
          </Select>

          <SenderSelect
            options={senders.options}
            value={senders.selectedKey}
            onChange={senders.setSelectedKey}
          />
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card className="p-12 text-center">
          <BookOpenText className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
          <p className="mt-3 text-sm text-slate-500">{t("common.noResults")}</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((template) => (
            <Card key={template.id} className="flex min-w-0 flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CountryBadge country={template.country} />
                  <Badge tone="neutral">{t(CATEGORY_LABEL[template.category])}</Badge>
                </div>
                {template.recommendedRegistered ? (
                  <Badge tone="accent">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    {t("tpl.registeredTip")}
                  </Badge>
                ) : null}
              </div>

              <h2 className="mt-4 text-base font-semibold text-slate-950">{template.name[locale]}</h2>
              <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-600">{template.description[locale]}</p>

              <p className="mt-4 truncate rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
                {template.defaultRecipient.name} · {template.subject}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  className="flex-1"
                  loading={creatingId === template.id}
                  disabled={!senders.ready || (creatingId !== null && creatingId !== template.id)}
                  onClick={() => applyTemplate(template)}
                >
                  {t("tpl.use")}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!senders.ready}
                  onClick={() => setPreviewTemplate(template)}
                  icon={<Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  {t("common.preview")}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <DinA4PreviewModal
        open={previewTemplate !== null}
        onClose={() => setPreviewTemplate(null)}
        title={previewTemplate ? previewTemplate.name[locale] : ""}
        letter={previewLetter}
        fileName={`sjabloon-${slugify(previewTemplate?.id ?? "brief")}.pdf`}
      />
    </div>
  );
}
