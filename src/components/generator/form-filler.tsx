"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  CheckCircle2,
  Download,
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
import { WizardNav, WizardSteps } from "./wizard-nav";
import { useToast } from "@/components/ui/toast";
import { Button, Card, Field, Input, Kicker, Select, Textarea } from "@/components/ui";
import { RecipientAddress } from "@/components/ui/recipient-address";
import { CountryFlag } from "@/components/ui/flags";
import { FormA4Preview } from "@/components/forms/form-a4-preview";
import { FormFieldsEditor, type EditableFormField } from "@/components/forms/form-fields-editor";
import { EmailModal } from "@/components/forms/email-modal";
import { SenderSelect } from "@/components/profiles/sender-select";
import { useCollection } from "@/hooks/use-collection";
import { useSenderProfiles } from "@/hooks/use-sender-profiles";
import { api, describeError } from "@/lib/api-client";
import { prepareUploadFile } from "@/lib/images/prepare";
import { downloadFormPdf, formPdfBase64, renderFormBody, type PrintableForm } from "@/lib/pdf/form-pdf";
import { isProfileComplete } from "@/lib/profile/repository";
import { BUILT_IN_FORMS, fillBuiltInForm, type BuiltInForm } from "@/lib/forms/library";
import { formatLetterDate, slugify } from "@/lib/format";
import type { ContactDto, FormFieldDto, LetterDto } from "@/lib/types";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAX_BYTES = 10 * 1024 * 1024;

interface FillResponse {
  form_title: string;
  form_language: "de" | "nl" | "other";
  recipient_name: string;
  recipient_line1: string;
  recipient_line2: string;
  recipient_email: string;
  fields: Array<{ id: string; label: string; value: string }>;
  summary: string;
  demo: boolean;
}

type Step = "upload" | "analyzing" | "review";

const MIETER_SAMPLE = {
  path: "/images/sample-mieterselbstauskunft.png",
  fileName: "mieterselbstauskunft.png",
  instruction: "2 Personen, keine Kinder, Nichtraucher, keine Haustiere, Mietbeginn 01.04.2026",
};

export function FormFiller({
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
  const contacts = useCollection<ContactDto>("/api/contacts");

  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [includeReferences, setIncludeReferences] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [contactId, setContactId] = useState(initialContactId ?? "");
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [fields, setFields] = useState<EditableFormField[]>([]);
  const [recipient, setRecipient] = useState({ name: "", line1: "", line2: "", email: "" });
  const [backgroundImage, setBackgroundImage] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const [busy, setBusy] = useState<null | "draft" | "order" | "pdf">(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const profile = senders.activeProfile;
  const profileReady = senders.ready && isProfileComplete(profile);

  function buildPrintable(): PrintableForm {
    return {
      sender: senders.sender,
      formTitle: formTitle.trim() || "Formular",
      fields: fields
        .filter((field) => field.label.trim().length > 0)
        .map((field) => ({
          id: field.id,
          label: field.label.trim(),
          value: field.value.trim(),
          x: (field as FormFieldDto).x,
          y: (field as FormFieldDto).y,
          width: (field as FormFieldDto).width,
          fontSize: (field as FormFieldDto).fontSize,
        })),
      date: formatLetterDate(),
      recipient: { name: recipient.name.trim(), line1: recipient.line1.trim(), line2: recipient.line2.trim() },
      backgroundImage,
      overlayMode: Boolean(backgroundImage),
    };
  }

  function acceptFile(prepared: File) {
    const normalizedType = prepared.type === "image/jpg" ? "image/jpeg" : prepared.type;
    if (!ALLOWED_TYPES.includes(normalizedType)) {
      setFileError(t("err.file_type"));
      return;
    }
    if (prepared.size > MAX_BYTES) {
      setFileError(t("err.file_too_large"));
      return;
    }
    setFileError(null);
    setAnalysisError(null);
    setFile(prepared);
    setPreviewUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return normalizedType.startsWith("image/") ? URL.createObjectURL(prepared) : null;
    });
    if (normalizedType.startsWith("image/")) {
      const reader = new FileReader();
      reader.onloadend = () => setBackgroundImage(reader.result as string);
      reader.readAsDataURL(prepared);
    } else {
      setBackgroundImage(null);
    }
  }

  async function selectFile(candidate: File) {
    setPreparing(true);
    try {
      acceptFile(await prepareUploadFile(candidate));
    } finally {
      setPreparing(false);
    }
  }

  async function loadSample() {
    setLoadingSample(true);
    try {
      const response = await fetch(MIETER_SAMPLE.path);
      if (!response.ok) throw new Error("failed");
      const blob = await response.blob();
      // Keep the bundled sample byte-identical so the demo recognises it;
      // user uploads still go through HEIC conversion and downscaling.
      acceptFile(new File([blob], MIETER_SAMPLE.fileName, { type: blob.type || "image/png" }));
      setBackgroundImage(MIETER_SAMPLE.path);
      setInstruction(MIETER_SAMPLE.instruction);
      toast.info(t("gen.sampleLoaded"));
    } catch {
      toast.error(t("err.generic"));
    } finally {
      setLoadingSample(false);
    }
  }

  /** Deterministic start from a known form: no upload needed, everything stays editable. */
  function startTemplate(form: BuiltInForm) {
    const filled = fillBuiltInForm(form, locale, {
      fullName: profile.fullName,
      street: profile.street,
      postalCode: profile.postalCode,
      city: profile.city,
      phone: profile.phone,
      email: profile.email,
      birthDate: profile.birthDate,
      references: profile.references,
    });
    clearFile();
    setBackgroundImage(form.imagePath || null);
    setFormTitle(filled.title);
    setFields(filled.fields);
    setSummary(t("guest.templateSummary"));
    setRecipient({ name: "", line1: "", line2: "", email: "" });
    setSavedId(null);
    setDemo(false);
    setInstruction("");
    setStep("review");
    toast.success(t("gen.templateApplied"));
  }

  function clearFile() {
    setFile(null);
    setFileError(null);
    setBackgroundImage(null);
    setPreviewUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
    if (inputRef.current) inputRef.current.value = "";
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (selected) void selectFile(selected);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) void selectFile(dropped);
  }

  function prefillRecipient(contact: ContactDto | undefined) {
    if (!contact) return;
    setRecipient((prev) => ({ ...prev, name: contact.name, line1: contact.line1, line2: contact.line2 }));
  }

  async function analyze() {
    if (!file || !senders.ready) return;
    setStep("analyzing");
    setAnalysisError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("locale", locale);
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
      const data = await api<FillResponse>("/api/fill-form", { method: "POST", body: form });
      setFormTitle(data.form_title);
      setSummary(data.summary);
      setFields(data.fields);
      setRecipient({ name: data.recipient_name, line1: data.recipient_line1, line2: data.recipient_line2, email: data.recipient_email });
      setDemo(data.demo);
      setSavedId(null);
      setStep("review");
      toast.success(t("form.analysisDone"));
    } catch (error) {
      setAnalysisError(describeError(error, t));
      setStep("upload");
    }
  }

  async function persist(status: "draft" | "ready"): Promise<LetterDto> {
    const title = (formTitle.trim() || "Formular").slice(0, 200);
    const cleanFields = fields
      .filter((field) => field.label.trim().length > 0)
      .map((field) => ({
        id: field.id,
        label: field.label.trim(),
        value: field.value.trim(),
        x: (field as FormFieldDto).x,
        y: (field as FormFieldDto).y,
        width: (field as FormFieldDto).width,
        fontSize: (field as FormFieldDto).fontSize,
      }));
    const payload = {
      kind: "form" as const,
      title,
      subject: title,
      body: renderFormBody(title, cleanFields),
      summary,
      recipientName: recipient.name.trim(),
      recipientLine1: recipient.line1.trim(),
      recipientLine2: recipient.line2.trim(),
      recipientEmail: recipient.email.trim(),
      formFields: cleanFields,
      formImageBase64: backgroundImage,
      sourceKind: file ? (file.type === "application/pdf" ? "pdf" : "image") : "none",
      sourceFileName: file?.name.slice(0, 255) ?? null,
      extraInstruction: instruction,
      senderProfileId: senders.profileId,
      status,
    };
    if (savedId) {
      return api<LetterDto>(`/api/letters/${savedId}`, { method: "PATCH", json: payload });
    }
    const created = await api<LetterDto>("/api/letters", { method: "POST", json: payload });
    setSavedId(created.id);
    return created;
  }

  async function saveDraft() {
    setBusy("draft");
    try {
      await persist("draft");
      toast.success(t("form.saved"));
    } catch (error) {
      toast.error(describeError(error, t));
    } finally {
      setBusy(null);
    }
  }

  async function downloadPdf() {
    setBusy("pdf");
    try {
      await downloadFormPdf(buildPrintable(), `formulier-${slugify(formTitle || "formulier")}.pdf`);
      toast.success(t("gen.pdfReady"));
    } catch {
      toast.error(t("admin.printFailed"));
    } finally {
      setBusy(null);
    }
  }

  async function ensureSavedForEmail(): Promise<string | undefined> {
    if (savedId) return savedId;
    try {
      const letter = await persist("draft");
      toast.success(t("form.saved"));
      return letter.id;
    } catch (error) {
      toast.error(describeError(error, t));
      return undefined;
    }
  }

  async function goToCheckout() {
    if (fields.length === 0) {
      toast.error(t("form.noFields"));
      return;
    }
    setBusy("order");
    try {
      const letter = await persist("ready");
      router.push(`/checkout?letterId=${letter.id}`);
    } catch (error) {
      toast.error(describeError(error, t));
      setBusy(null);
    }
  }

  function restart() {
    clearFile();
    setBackgroundImage(null);
    setInstruction("");
    setFields([]);
    setFormTitle("");
    setSummary("");
    setRecipient({ name: "", line1: "", line2: "", email: "" });
    setSavedId(null);
    setDemo(false);
    setEmailOpen(false);
    setStep("upload");
  }

  const stepIndex = step === "upload" ? 0 : step === "analyzing" ? 1 : 2;
  const wizardSteps = [
    { label: t("gen.stepUpload"), icon: Upload },
    { label: t("gen.stepAnalyze"), icon: Wand2 },
    { label: t("gen.stepReview"), icon: ScanLine },
  ];
  // An analyzed form may be revisited without re-running the analysis.
  const hasResult = fields.length > 0 || Boolean(formTitle.trim());
  function jumpTo(index: number) {
    if (step === "analyzing") return;
    if (index === 0) setStep("upload");
    else if (index === wizardSteps.length - 1 && hasResult) setStep("review");
  }

  return (
    <div className="space-y-8">
      <div>
        <Kicker>{t("form.badge")}</Kicker>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{t("form.title")}</h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">{t("form.subtitle")}</p>
      </div>

      <WizardSteps steps={wizardSteps} currentIndex={stepIndex} onSelect={jumpTo} />

      {step === "upload" || step === "analyzing" ? (
        <>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <Card className="min-w-0 p-5 sm:p-6 lg:col-span-3">
            {step === "analyzing" ? (
              <div className="flex flex-col items-center py-8 text-center" aria-busy="true">
                <Loader2 className="h-9 w-9 animate-spin text-accent" aria-hidden="true" />
                <h2 className="mt-5 text-lg font-semibold text-slate-950">{t("form.analyzing")}</h2>
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={previewUrl} alt="" className="mt-5 max-h-44 rounded-xl opacity-90 ring-1 ring-slate-200" />
                ) : null}
              </div>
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
                    accept="image/*,application/pdf,.heic,.heif"
                    className="sr-only"
                    onChange={onInputChange}
                    aria-label={t("gen.dropTitle")}
                  />
                  {preparing ? (
                    <Loader2 className="h-8 w-8 animate-spin text-accent" aria-hidden="true" />
                  ) : file ? (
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
                      <div className="grid h-16 w-16 place-items-center rounded-2xl bg-white text-accent shadow-sm ring-1 ring-slate-200 transition group-hover:scale-105">
                        <Upload className="h-7 w-7" aria-hidden="true" />
                      </div>
                      <p className="mt-5 text-base font-semibold text-slate-900">{t("gen.dropTitle")}</p>
                      <p className="mt-1.5 max-w-sm text-sm text-slate-500">{t("form.dropHint")}</p>
                      <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-slate-500">
                        <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("gen.tipPhoto")}
                      </p>
                    </>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold text-mute">
                  <span>{t("gen.sampleIntro")}</span>
                  <button
                    type="button"
                    disabled={loadingSample}
                    onClick={loadSample}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-white px-3 py-2 font-semibold text-ink transition hover:border-accent hover:text-accent disabled:opacity-50"
                  >
                    {loadingSample ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : <FileText className="h-3 w-3" aria-hidden="true" />}
                    {t("form.sampleMieter")}
                  </button>
                </div>

                <div className="mt-4 rounded-[1.15rem] border border-line bg-paper/80 p-3.5">
                  <p className="text-xs font-semibold text-ink-2">{t("guest.pickForm")}</p>
                  <p className="mt-0.5 text-xs text-mute">{t("gen.pickFormHint")}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {BUILT_IN_FORMS.map((form) => (
                      <button
                        key={form.id}
                        type="button"
                        onClick={() => startTemplate(form)}
                        className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-white px-3 py-2 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent-deep"
                      >
                        <CountryFlag country={form.country} size="sm" />
                        {form.name[locale]}
                      </button>
                    ))}
                  </div>
                </div>

                {fileError || analysisError ? (
                  <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 ring-1 ring-rose-200">
                    {fileError ?? analysisError}
                  </p>
                ) : null}

                <div className="mt-6 space-y-5">
                  <Field label={t("form.instructionLabel")} htmlFor="form-instruction">
                    <Textarea
                      id="form-instruction"
                      rows={3}
                      maxLength={1000}
                      value={instruction}
                      onChange={(event) => setInstruction(event.target.value)}
                      placeholder={t("form.instructionPlaceholder")}
                    />
                  </Field>
                  <Field label={t("gen.contactLabel")} htmlFor="form-contact">
                    <Select
                      id="form-contact"
                      value={contactId}
                      onChange={(event) => {
                        setContactId(event.target.value);
                        prefillRecipient(contacts.items.find((item) => item.id === event.target.value));
                      }}
                    >
                      <option value="">{t("gen.contactNone")}</option>
                      {contacts.items.map((contact) => (
                        <option key={contact.id} value={contact.id}>
                          {contact.name} ({contact.country})
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Button size="lg" className="w-full" disabled={!file || !senders.ready} onClick={analyze} icon={<Sparkles className="h-4 w-4" aria-hidden="true" />}>
                    {t("form.analyze")}
                  </Button>
                </div>
              </>
            )}
          </Card>

          <div className="min-w-0 space-y-5 lg:col-span-2">
            <Card className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900">{t("gen.senderSelect")}</h2>
                <Link href={senders.isLocal ? "/profiel" : "/clienten"} className="text-xs font-semibold text-brand-600 hover:text-brand-700">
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
                  <p>
                    {profile.postalCode} {profile.city}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-slate-500">{t("prof.incomplete")}</p>
              )}
              {!!profile.references.length && (
                <label className="flex items-start gap-2 text-[13px] font-semibold text-ink">
                  <input type="checkbox" checked={includeReferences} onChange={(e) => setIncludeReferences(e.target.checked)} className="mt-0.5 size-4 shrink-0" />
                  <span>
                    {t("gen.referenceOption")}
                    <span className="mt-1 block text-xs font-normal leading-relaxed text-mute">{t("gen.referenceHint")}</span>
                  </span>
                </label>
              )}
            </Card>
            <Card className="p-5">
              <div className="flex gap-3 text-sm leading-relaxed text-slate-600">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                <p>{t("form.honestyNote")}</p>
              </div>
            </Card>
          </div>
        </div>
        {step === "upload" ? (
          <WizardNav
            onBack={() => router.replace("/generator")}
            onNext={hasResult ? () => setStep("review") : undefined}
            nextLabel={t("gen.nextResult")}
            nextHidden={!hasResult}
          />
        ) : null}
        </>
      ) : (
        <div className="space-y-6">
          {demo ? (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              {t("form.demoBanner")}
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
                <Kicker>{t("form.summaryLabel")}</Kicker>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{summary || t("common.none")}</p>
              </Card>

              <Card className="space-y-4 p-5 sm:p-6">
                <h2 className="text-base font-semibold text-slate-950">{t("form.recipientTitle")}</h2>
                <div className="grid gap-4">
                  <RecipientAddress
                    idPrefix="form-recipient"
                    label={t("field.recipientAddress")}
                    value={{ name: recipient.name, line1: recipient.line1, line2: recipient.line2 }}
                    onChange={(next) => setRecipient({ ...recipient, name: next.name, line1: next.line1, line2: next.line2 })}
                  />
                  <Field label={t("mail.to")} htmlFor="form-rcp-email">
                    <Input
                      id="form-rcp-email"
                      type="email"
                      value={recipient.email}
                      maxLength={255}
                      placeholder="vermieter@beispiel.de"
                      onChange={(e) => setRecipient({ ...recipient, email: e.target.value })}
                    />
                  </Field>
                </div>
              </Card>

              <Card className="space-y-4 p-5 sm:p-6">
                <h2 className="text-base font-semibold text-slate-950">{t("form.fieldsTitle")}</h2>
                <FormFieldsEditor fields={fields} onChange={setFields} disabled={busy !== null} />
              </Card>

              <Card className="space-y-3 p-5 sm:p-6">
                <Button size="lg" className="w-full" variant="accent" loading={busy === "order"} disabled={busy !== null && busy !== "order"} onClick={goToCheckout} icon={<Send className="h-4 w-4" aria-hidden="true" />}>
                  {t("form.orderNow")}
                </Button>
                <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(13rem,100%),1fr))]">
                  <Button variant="secondary" loading={false} disabled={busy !== null} onClick={() => setEmailOpen(true)} icon={<Mail className="h-4 w-4" aria-hidden="true" />}>
                    {t("form.emailButton")}
                  </Button>
                  <Button variant="primary" loading={busy === "pdf"} disabled={busy !== null && busy !== "pdf"} onClick={downloadPdf} icon={<FileText className="h-4 w-4" aria-hidden="true" />}>
                    {t("form.generatePdf")}
                  </Button>
                  <Button variant="outline" onClick={() => window.print()} icon={<Printer className="h-4 w-4" aria-hidden="true" />}>
                    {t("gen.printNow")}
                  </Button>
                  <Button variant="outline" loading={busy === "draft"} disabled={busy !== null && busy !== "draft"} onClick={saveDraft} icon={savedId ? <Save className="h-4 w-4" aria-hidden="true" /> : <Mail className="h-4 w-4" aria-hidden="true" />}>
                    {savedId ? t("gen.update") : t("form.saveDraft")}
                  </Button>
                  <Button variant="ghost" onClick={restart} icon={<X className="h-4 w-4" aria-hidden="true" />}>
                    {t("form.restart")}
                  </Button>
                </div>
                {savedId ? (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("form.saved")}
                  </p>
                ) : null}
              </Card>
            </div>

            <div className="lg:col-span-3">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">{t("form.previewTitle")}</h2>
                <span className="text-xs text-slate-500">{t("gen.windowHint")}</span>
              </div>
              <div className="lg:sticky lg:top-6">
                <FormA4Preview form={buildPrintable()} />
              </div>
              <p className="mt-3 text-xs text-slate-500">{t("admin.printHint")}</p>
            </div>
          </div>
          <WizardNav onBack={() => setStep("upload")} nextHidden nextLabel={t("gen.nextResult")} />
        </div>
      )}

      {emailOpen && (
        <EmailModal
          open
          onClose={() => setEmailOpen(false)}
          defaultTo={recipient.email}
          defaultSubject={formTitle}
          defaultText={`${formTitle} — ${t("mail.freeNote")}`}
          letterId={savedId ?? undefined}
          getPdf={async () => {
            await ensureSavedForEmail();
            const { base64 } = await formPdfBase64(buildPrintable());
            return { base64, filename: `formulier-${slugify(formTitle || "formulier")}.pdf` };
          }}
        />
      )}
    </div>
  );
}
