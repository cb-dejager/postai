"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent, type ChangeEvent } from "react";
import {
  BookOpenText,
  Camera,
  Check,
  CheckCircle2,
  FilePlus2,
  FileText,
  ImageIcon,
  Loader2,
  Mail,
  Pencil,
  Printer,
  Save,
  ScanLine,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/messages";
import { useToast } from "@/components/ui/toast";
import { Button, Card, Field, Kicker, Select, Textarea } from "@/components/ui";
import { CountryFlag, countryFlagEmoji } from "@/components/ui/flags";
import { DinA4Preview } from "@/components/letters/din-a4-preview";
import { LetterDeadlines } from "@/components/agenda/letter-deadlines";
import { useAgenda } from "@/components/agenda/agenda-provider";
import type { DeadlineHint } from "@/lib/agenda/types";
import type { NewLetter } from "@/lib/validation";
import { LetterFields } from "@/components/letters/letter-fields";
import { SenderSelect } from "@/components/profiles/sender-select";
import { useCollection } from "@/hooks/use-collection";
import { useLetterLink } from "@/hooks/use-letter-link";
import { useSenderProfiles } from "@/hooks/use-sender-profiles";
import { api, describeError } from "@/lib/api-client";
import { downloadLetterPdf } from "@/lib/pdf/din5008-pdf";
import { isProfileComplete } from "@/lib/profile/repository";
import { formatLetterDate, slugify } from "@/lib/format";
import type { PrintableLetter } from "@/lib/letters/layout";
import type { ContactDto, LetterContent, LetterDto } from "@/lib/types";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAX_BYTES = 10 * 1024 * 1024;

const EMPTY_CONTENT: LetterContent = {
  recipientName: "",
  recipientLine1: "",
  recipientLine2: "",
  reference: "",
  subject: "",
  body: "",
  summary: "",
};

/** Shape returned by POST /api/generate-letter (strict DIN 5008 JSON). */
interface GenerateResponse {
  ontvanger_naam: string;
  ontvanger_adresregel_1: string;
  ontvanger_adresregel_2: string;
  referentie: string;
  onderwerp: string;
  brief_inhoud: string;
  samenvatting: string;
  demo: boolean;
  deadlineHint: DeadlineHint | null;
}

type Step = "upload" | "analyzing" | "review";

const ANALYSIS_STEPS: MessageKey[] = ["gen.stepRead", "gen.stepProfile", "gen.stepDraft"];

const SAMPLE_DOCS = [
  { key: "de", path: "/images/sample-finanzamt-brief.png", fileName: "finanzamt-werbungskosten-2025.png", labelKey: "gen.sampleDe" as const },
  { key: "nl", path: "/images/sample-belastingdienst-brief.png", fileName: "belastingdienst-zorgtoeslag-2026.png", labelKey: "gen.sampleNl" as const },
];

export function LetterGenerator({
  initialContactId,
  initialProfileId,
}: {
  initialContactId?: string;
  initialProfileId?: string;
}) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const senders = useSenderProfiles(initialProfileId);
  const letterLink = useLetterLink(senders.selectedKey);
  const contacts = useCollection<ContactDto>("/api/contacts");

  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loadingSample, setLoadingSample] = useState<string | null>(null);
  const [includeReferences, setIncludeReferences] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [contactId, setContactId] = useState(initialContactId ?? "");
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [demo, setDemo] = useState(false);
  const [content, setContent] = useState<LetterContent>(EMPTY_CONTENT);
  const { refresh: refreshAgenda } = useAgenda();
  const [deadlineHint, setDeadlineHint] = useState<DeadlineHint | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [showWindow, setShowWindow] = useState(true);
  const [showFoldMarks, setShowFoldMarks] = useState(true);
  const [busy, setBusy] = useState<null | "draft" | "order" | "pdf" | "blank">(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const profile = senders.activeProfile;
  const profileReady = senders.ready && isProfileComplete(profile);
  const letterForPreview: PrintableLetter = { sender: senders.sender, content, date: formatLetterDate() };

  function selectFile(candidate: File) {
    const normalizedType = candidate.type === "image/jpg" ? "image/jpeg" : candidate.type;
    if (!ALLOWED_TYPES.includes(normalizedType)) {
      setFileError(t("err.file_type"));
      return;
    }
    if (candidate.size > MAX_BYTES) {
      setFileError(t("err.file_too_large"));
      return;
    }
    setFileError(null);
    setAnalysisError(null);
    setFile(candidate);
    setPreviewUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return normalizedType.startsWith("image/") ? URL.createObjectURL(candidate) : null;
    });
  }

  async function loadSample(sample: (typeof SAMPLE_DOCS)[number]) {
    setLoadingSample(sample.key);
    try {
      const response = await fetch(sample.path);
      if (!response.ok) throw new Error("failed");
      const blob = await response.blob();
      const mimeType = ALLOWED_TYPES.includes(blob.type) ? blob.type : "image/jpeg";
      selectFile(new File([blob], sample.fileName, { type: mimeType }));
      toast.info(t("gen.sampleLoaded"));
    } catch {
      toast.error(t("err.generic"));
    } finally {
      setLoadingSample(null);
    }
  }

  function clearFile() {
    setFile(null);
    setFileError(null);
    setPreviewUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
    if (inputRef.current) inputRef.current.value = "";
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (selected) selectFile(selected);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) selectFile(dropped);
  }

  async function analyze() {
    if (!file || !senders.ready) return;
    setStep("analyzing");
    setAnalysisError(null);
    setAnalysisProgress(0);

    const timers = [
      window.setTimeout(() => setAnalysisProgress(1), 1100),
      window.setTimeout(() => setAnalysisProgress(2), 2300),
    ];

    try {
      const selectedContact = contacts.items.find((item) => item.id === contactId);
      const form = new FormData();
      form.append("file", file);
      form.append("locale", locale);
      form.append("includeDeadline", "1");
      form.append("instruction", instruction);
      form.append(
        "profile",
        JSON.stringify({
          fullName: profile.fullName,
          street: profile.street,
          postalCode: profile.postalCode,
          city: profile.city,
          country: profile.country,
          email: profile.email,
          phone: profile.phone,
          birthDate: profile.birthDate,
          references: includeReferences ? profile.references.map(({ label, value }) => ({ label, value })) : [],
        }),
      );
      if (selectedContact) {
        form.append(
          "contact",
          JSON.stringify({ name: selectedContact.name, line1: selectedContact.line1, line2: selectedContact.line2 }),
        );
      }

      const data = await api<GenerateResponse>("/api/generate-letter", { method: "POST", body: form });

      setContent({
        recipientName: data.ontvanger_naam,
        recipientLine1: data.ontvanger_adresregel_1,
        recipientLine2: data.ontvanger_adresregel_2,
        reference: data.referentie,
        subject: data.onderwerp,
        body: data.brief_inhoud,
        summary: data.samenvatting,
      });
      setDemo(data.demo);
      setDeadlineHint(data.deadlineHint);
      setSavedId(null);
      setStep("review");
      toast.success(t("gen.analysisDone"));
    } catch (error) {
      setAnalysisError(describeError(error, t));
      setStep("upload");
    } finally {
      timers.forEach((timer) => window.clearTimeout(timer));
    }
  }

  async function startBlankLetter() {
    setBusy("blank");
    try {
      const selectedContact = contacts.items.find((item) => item.id === contactId);
      const created = await api<LetterDto>("/api/letters", {
        method: "POST",
        json: {
          title: t("letters.blankTitle"),
          senderProfileId: senders.profileId,
          recipientName: selectedContact?.name ?? "",
          recipientLine1: selectedContact?.line1 ?? "",
          recipientLine2: selectedContact?.line2 ?? "",
          body: `${t("letters.blankBody")}${profile.fullName || ""}`,
          sourceKind: "none",
          status: "draft",
        },
      });
      router.push(letterLink(`/brieven/${created.id}`));
    } catch (error) {
      toast.error(describeError(error, t));
      setBusy(null);
    }
  }

  const draft: NewLetter = {
    ...content,
    senderProfileId: senders.profileId,
    title: (content.subject.trim() || t("letters.untitled")).slice(0, 200),
    sourceKind: file ? (file.type === "application/pdf" ? "pdf" : "image") : "none",
    sourceFileName: file?.name.slice(0, 255) ?? null,
    extraInstruction: instruction,
    deadlineHint,
  };

  async function persist(status: "draft" | "ready"): Promise<LetterDto> {
    if (savedId) {
      const letter = await api<LetterDto>(`/api/letters/${savedId}`, { method: "PATCH", json: { ...draft, status } });
      void refreshAgenda();
      return letter;
    }
    const created = await api<LetterDto>("/api/letters", {
      method: "POST", json: { ...draft, status },
    });
    setSavedId(created.id);
    return created;
  }

  async function saveDraft() {
    setBusy("draft");
    try {
      await persist("draft");
      toast.success(t(savedId ? "letters.saved" : "letters.created"));
    } catch (error) {
      toast.error(describeError(error, t));
    } finally {
      setBusy(null);
    }
  }

  async function downloadPdf() {
    setBusy("pdf");
    try {
      await downloadLetterPdf(letterForPreview, `brief-${slugify(content.subject || "brief")}.pdf`, showFoldMarks);
      toast.success(t("gen.pdfReady"));
    } catch {
      toast.error(t("admin.printFailed"));
    } finally {
      setBusy(null);
    }
  }

  async function goToCheckout() {
    if (!content.body.trim()) {
      toast.error(t("err.letter_empty"));
      return;
    }
    setBusy("order");
    try {
      const letter = await persist("ready");
      router.push(letterLink("/checkout", letter.id));
    } catch (error) {
      toast.error(describeError(error, t));
      setBusy(null);
    }
  }

  function restart() {
    clearFile();
    setInstruction("");
    setIncludeReferences(false);
    setContent(EMPTY_CONTENT);
    setDeadlineHint(null);
    setSavedId(null);
    setDemo(false);
    setStep("upload");
  }

  const stepIndex = step === "upload" ? 0 : step === "analyzing" ? 1 : 2;
  const wizardSteps = [
    { label: t("gen.stepUpload"), icon: Upload },
    { label: t("gen.stepAnalyze"), icon: Wand2 },
    { label: t("gen.stepReview"), icon: ScanLine },
  ];
  const templatesHref = letterLink("/sjablonen");

  return (
    <div className="space-y-8">
      <div className="space-y-5">
        <div>
          <Kicker>{t("nav.generator")}</Kicker>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{t("gen.title")}</h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">{t("gen.subtitle")}</p>
        </div>

        <ol className="grid grid-cols-3 gap-2 sm:gap-3" aria-label={t("common.steps")}>
          {wizardSteps.map((item, index) => {
            const done = index < stepIndex;
            const active = index === stepIndex;
            const Icon = item.icon;
            return (
              <li
                key={item.label}
                className={`flex items-center gap-2.5 rounded-full border px-3 py-2 text-sm font-semibold transition max-sm:flex-col max-sm:justify-center max-sm:gap-1 max-sm:rounded-2xl max-sm:px-1 max-sm:text-[11px] ${
                  active
                    ? "border-[#6f42ec3d] bg-[#f5f3ff] text-accent-deep"
                    : done
                      ? "border-[#1d7a5730] bg-mint text-mint-deep"
                      : "border-line bg-white text-mute"
                }`}
                aria-current={active ? "step" : undefined}
              >
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${
                    done ? "bg-mint-deep text-white" : active ? "bg-accent text-white" : "bg-canvas text-mute"
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
                </span>
                <span className="sm:hidden">{index === 2 ? t("gen.reviewShort") : item.label}</span>
                <span className="hidden truncate sm:inline">{item.label}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {step === "upload" || step === "analyzing" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <Card className="min-w-0 p-5 sm:p-6 lg:col-span-3">
            {step === "analyzing" ? (
              <AnalyzingPanel progress={analysisProgress} previewUrl={previewUrl} fileName={file?.name} t={t} />
            ) : (
              <>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => inputRef.current?.click()}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") inputRef.current?.click();
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                  className={`group relative flex min-h-64 cursor-pointer flex-col items-center justify-center rounded-[1.35rem] border border-dashed p-6 text-center transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#7c5cf524] ${
                    dragging
                      ? "border-accent bg-[#f5f3ff]"
                      : file
                        ? "border-[#6f42ec45] bg-[#f5f3ff]/55"
                        : "border-line-strong bg-paper hover:border-accent hover:bg-[#f5f3ff]/40"
                  }`}
                >
                  <input
                    ref={inputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="sr-only"
                    onChange={onInputChange}
                    aria-label={t("gen.dropTitle")}
                  />

                  {file ? (
                    <div className="flex w-full flex-col items-center gap-4">
                      {previewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={previewUrl} alt="" className="max-h-64 rounded-xl object-contain shadow-md ring-1 ring-slate-900/10" />
                      ) : (
                        <div className="grid h-20 w-16 place-items-center rounded-lg bg-white shadow-md ring-1 ring-slate-200">
                          <FileText className="h-8 w-8 text-rose-500" aria-hidden="true" />
                        </div>
                      )}
                      <p className="max-w-full truncate text-sm font-medium text-slate-800">
                        {t("gen.selectedFile", { name: file.name })}
                      </p>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          clearFile();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("gen.removeFile")}
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="grid size-[90px] place-items-center rounded-3xl bg-brand-50 text-accent shadow-inner ring-1 ring-accent/10 transition group-hover:scale-105"><Camera className="size-10" strokeWidth={1.6} aria-hidden="true" /></span>
                      <p className="mt-2 text-[17px] font-bold text-ink">{t("gen.dropTitle")}</p>
                      <p className="mt-1.5 max-w-sm text-sm text-slate-500">{t("gen.dropText")}</p>
                      <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-slate-500">
                        <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("gen.tipPhoto")}
                      </p>
                    </>
                  )}
                </div>

                {/* 1-click realistic sample letters for instant testing */}
                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold text-mute">
                  <span>{t("gen.sampleIntro")}</span>
                  {SAMPLE_DOCS.map((sample) => (
                    <button
                      key={sample.key}
                      type="button"
                      disabled={loadingSample !== null}
                      onClick={() => loadSample(sample)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-white px-3 py-2 font-semibold text-ink transition hover:border-accent hover:text-accent disabled:opacity-50"
                    >
                      {loadingSample === sample.key ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <CountryFlag country={sample.key === "de" ? "DE" : "NL"} size="xs" />
                      )}
                      {t(sample.labelKey)}
                    </button>
                  ))}
                </div>

                {fileError || analysisError ? (
                  <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 ring-1 ring-rose-200">
                    {fileError ?? analysisError}
                  </p>
                ) : null}

                <div className="mt-6 space-y-5">
                  <Field label={t("gen.instructionLabel")} htmlFor="instruction">
                    <Textarea
                      id="instruction"
                      rows={3}
                      maxLength={1000}
                      value={instruction}
                      onChange={(event) => setInstruction(event.target.value)}
                      placeholder={t("gen.instructionPlaceholder")}
                    />
                  </Field>

                  <Field label={t("gen.contactLabel")} htmlFor="contact">
                    <Select id="contact" value={contactId} onChange={(event) => setContactId(event.target.value)}>
                      <option value="">{t("gen.contactNone")}</option>
                      {contacts.items.map((contact) => (
                        <option key={contact.id} value={contact.id}>
                          {countryFlagEmoji(contact.country)} {contact.name}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <Button
                    size="lg"
                    className="w-full"
                    disabled={!file || !senders.ready || loadingSample !== null}
                    onClick={analyze}
                    icon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
                  >
                    {t("gen.analyze")}
                  </Button>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 text-sm">
                  <span className="text-slate-500">{t("gen.orManual")}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={templatesHref}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-white px-3.5 text-xs font-semibold text-ink transition hover:border-ink"
                    >
                      <BookOpenText className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      {t("gen.browseTemplates")}
                    </Link>
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={busy === "blank"}
                      disabled={!senders.ready}
                      onClick={startBlankLetter}
                      icon={<FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />}
                    >
                      {t("gen.startBlank")}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </Card>

          <div className="min-w-0 space-y-5 lg:col-span-2">
            <Card className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900">{t("gen.senderSelect")}</h2>
                <Link
                  href={senders.isLocal ? "/profiel" : "/clienten"}
                  className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  {t("common.edit")}
                </Link>
              </div>
              <SenderSelect
                options={senders.options}
                value={senders.selectedKey}
                onChange={(key) => { setIncludeReferences(false); senders.setSelectedKey(key); }}
                disabled={step === "analyzing"}
              />
              {senders.ready && profile.fullName ? (
                <div className="space-y-1 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-600">
                  <p className="font-semibold text-slate-900">{profile.fullName}</p>
                  {profile.street ? <p>{profile.street}</p> : null}
                  {profile.postalCode || profile.city ? (
                    <p>
                      {profile.postalCode} {profile.city}
                    </p>
                  ) : null}
                  <p className="pt-1 text-xs text-slate-500">
                    {t(profile.country === "NL" ? "common.country.NL" : "common.country.DE")}
                    {profile.references.length > 0 ? ` · ${t("clients.refsCount", { count: profile.references.length })}` : ""}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-slate-500">{t("prof.incomplete")}</p>
              )}
              {!!profile.references.length && (
                <label className="flex items-start gap-2 text-[13px] font-semibold text-ink">
                  <input type="checkbox" checked={includeReferences} disabled={step === "analyzing"} onChange={(e) => setIncludeReferences(e.target.checked)} className="mt-0.5 size-4 shrink-0" />
                  <span>{t("gen.referenceOption")}<span className="mt-1 block text-xs font-normal leading-relaxed text-mute">{t("gen.referenceHint")}</span></span>
                </label>
              )}
              {senders.isLocalSample ? (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{t("prof.sampleBanner")}</p>
              ) : null}
            </Card>

            <Card className="p-5">
              <div className="flex gap-3 text-sm leading-relaxed text-slate-600">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                <div>
                  <p>{t("privacy.text")}</p>
                  <Link href="/juridisch#privacy" className="mt-2 inline-block text-xs font-semibold text-brand-700 hover:text-brand-800">
                    {t("prof.privacyLink")}
                  </Link>
                </div>
              </div>
            </Card>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {demo ? (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              {t("gen.demoBanner")}
            </div>
          ) : null}

          {!profileReady ? (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <Pencil className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              <p className="flex-1">
                {t("gen.profileMissing")}{" "}
                <Link href="/profiel" className="font-semibold underline underline-offset-2">
                  {t("gen.profileLink")}
                </Link>
              </p>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            <div className="min-w-0 space-y-6 lg:col-span-2">
              <Card className="p-5 sm:p-6">
                <Kicker>{t("letters.summaryLabel")}</Kicker>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{content.summary || t("common.none")}</p>
              </Card>

              <LetterDeadlines
                letter={savedId ? { id: savedId, title: draft.title, recipientName: content.recipientName, status: "draft" } : undefined}
                draft={draft}
                hint={deadlineHint}
                analyzed={!demo}
                disabled={busy !== null}
                onDraftSaved={setSavedId}
              />

              <Card className="space-y-4 p-5 sm:p-6">
                <Field label={t("gen.senderSelect")} htmlFor="review-sender">
                  <SenderSelect
                    id="review-sender"
                    options={senders.options}
                    value={senders.selectedKey}
                    onChange={(key) => { senders.setSelectedKey(key); toast.info(t("sender.review")); }}
                    disabled={busy !== null}
                  />
                </Field>
                <div className="border-t border-slate-100 pt-4">
                  <h2 className="text-base font-semibold text-slate-950">{t("letters.reviewTitle")}</h2>
                  <p className="mt-1 text-sm text-slate-600">{t("letters.reviewText")}</p>
                </div>
                <LetterFields value={content} onChange={setContent} disabled={busy !== null} />
              </Card>

              <Card className="space-y-3 p-5 sm:p-6">
                <Button
                  size="lg"
                  className="w-full"
                  variant="accent"
                  loading={busy === "order"}
                  disabled={!senders.ready || (busy !== null && busy !== "order")}
                  onClick={goToCheckout}
                  icon={<Send className="h-4 w-4" aria-hidden="true" />}
                >
                  {t("gen.orderNow")}
                </Button>
                <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(13rem,100%),1fr))]">
                  <Button
                    variant="primary"
                    loading={busy === "pdf"}
                    disabled={busy !== null && busy !== "pdf"}
                    onClick={downloadPdf}
                    icon={<FileText className="h-4 w-4" aria-hidden="true" />}
                  >
                    {t("gen.generatePdf")}
                  </Button>
                  <Button variant="outline" onClick={() => window.print()} icon={<Printer className="h-4 w-4" aria-hidden="true" />}>
                    {t("gen.printNow")}
                  </Button>
                  <Button
                    variant="outline"
                    loading={busy === "draft"}
                    disabled={busy !== null && busy !== "draft"}
                    onClick={saveDraft}
                    icon={savedId ? <Save className="h-4 w-4" aria-hidden="true" /> : <Mail className="h-4 w-4" aria-hidden="true" />}
                  >
                    {savedId ? t("gen.update") : t("gen.saveDraft")}
                  </Button>
                  <Button variant="ghost" onClick={restart} icon={<X className="h-4 w-4" aria-hidden="true" />}>
                    {t("gen.restart")}
                  </Button>
                </div>
                {savedId ? (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("letters.created")} ·{" "}
                    <Link href={letterLink(`/brieven/${savedId}`)} className="underline underline-offset-2">
                      {t("common.open")}
                    </Link>
                  </p>
                ) : null}
              </Card>
            </div>

            <div className="lg:col-span-3">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">{t("gen.previewTitle")}</h2>
                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={showWindow}
                      onChange={(event) => setShowWindow(event.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                    />
                    {t("gen.toggleWindow")}
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={showFoldMarks}
                      onChange={(event) => setShowFoldMarks(event.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                    />
                    {t("gen.toggleFolds")}
                  </label>
                </div>
              </div>
              <div className="lg:sticky lg:top-6">
                <DinA4Preview letter={letterForPreview} showWindow={showWindow} showFoldMarks={showFoldMarks} />
              </div>
              <p className="mt-3 text-xs text-slate-500">{t("admin.printHint")}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AnalyzingPanel({
  progress,
  previewUrl,
  fileName,
  t,
}: {
  progress: number;
  previewUrl: string | null;
  fileName?: string;
  t: (key: MessageKey) => string;
}) {
  return (
    <div className="flex flex-col items-center py-6 text-center">
      <div className="relative">
        <div className="absolute -inset-4 animate-pulse rounded-full bg-[#6f42ec]/25 blur-xl" />
        <div className="relative h-20 w-20 overflow-hidden rounded-3xl shadow-[0_18px_40px_-14px_#6f42ec88] ring-2 ring-[#6f42ec40]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo/collabrains-partner-api-icon-512.png"
            alt="CollaBrains AI"
            width={80}
            height={80}
            className="h-full w-full object-cover"
          />
        </div>
      </div>
      <h2 className="mt-7 text-lg font-semibold text-slate-950">{t("gen.analyzing")}</h2>
      {previewUrl ? (
        <div className="relative mt-5 overflow-hidden rounded-2xl border border-line shadow-md">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="" className="max-h-44 opacity-90" />
          <div className="scanline" aria-hidden="true" />
        </div>
      ) : fileName ? (
        <p className="mt-4 text-sm text-mute">{fileName}</p>
      ) : null}

      <ul className="mt-8 w-full max-w-sm space-y-3 text-left">
        {ANALYSIS_STEPS.map((key, index) => {
          const done = index < progress;
          const active = index === progress;
          return (
            <li key={key} className={`flex items-center gap-3 text-sm ${done || active ? "text-slate-900" : "text-slate-400"}`}>
              <span
                className={`grid h-6 w-6 place-items-center rounded-full ${
                  done ? "bg-emerald-100 text-emerald-700" : active ? "bg-brand-100 text-brand-700" : "bg-slate-100 text-slate-400"
                }`}
              >
                {done ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : active ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : null}
              </span>
              {t(key)}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
