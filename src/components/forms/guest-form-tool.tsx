"use client";

import Link from "next/link";
import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  ArrowRight,
  Check,
  FileText,
  ImageIcon,
  Loader2,
  Mail,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/messages";
import { useToast } from "@/components/ui/toast";
import { Button, Card, Field, Input, Select } from "@/components/ui";
import { FormA4Preview } from "@/components/forms/form-a4-preview";
import { CountryFlag } from "@/components/ui/flags";
import { FormFieldsEditor, type EditableFormField } from "@/components/forms/form-fields-editor";
import { EmailModal } from "@/components/forms/email-modal";
import { api, describeError } from "@/lib/api-client";
import { prepareUploadFile } from "@/lib/images/prepare";
import { downloadFormPdf, formPdfBase64, type PrintableForm } from "@/lib/pdf/form-pdf";
import { formatLetterDate, slugify } from "@/lib/format";
import { BUILT_IN_FORMS, fillBuiltInForm, type BuiltInForm } from "@/lib/forms/library";
import type { FormFieldDto } from "@/lib/types";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAX_BYTES = 10 * 1024 * 1024;

const SAMPLE = {
  path: "/images/sample-mieterselbstauskunft.png",
  fileName: "mieterselbstauskunft.png",
  instruction: "2 Personen, keine Kinder, Nichtraucher, keine Haustiere, Mietbeginn 01.04.2026",
};

type Step = "upload" | "analyzing" | "review";

interface FillResponse {
  form_title: string;
  recipient_name: string;
  recipient_line1: string;
  recipient_line2: string;
  recipient_email: string;
  fields: Array<{ id: string; label: string; value: string }>;
  summary: string;
  demo: boolean;
  remaining: number;
}

const STEPS: MessageKey[] = ["guest.stepUpload", "guest.stepAnalyze", "guest.stepReview"];

/**
 * Free, no-account form filler. Nothing is uploaded to storage: the file is read
 * once, the PDF is rendered in the browser and the result is only emailed if asked.
 */
export function GuestFormTool() {
  const { t, locale } = useI18n();
  const toast = useToast();

  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [sender, setSender] = useState({
    fullName: "",
    street: "",
    postalCode: "",
    city: "",
    country: (locale === "de" ? "DE" : "NL") as "NL" | "DE",
  });
  const [formTitle, setFormTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [fields, setFields] = useState<EditableFormField[]>([]);
  const [recipient, setRecipient] = useState({ name: "", line1: "", line2: "", email: "" });
  const [backgroundImage, setBackgroundImage] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [busy, setBusy] = useState<null | "pdf">(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const senderReady = Boolean(
    sender.fullName.trim() && sender.street.trim() && sender.postalCode.trim() && sender.city.trim(),
  );

  function acceptFile(prepared: File) {
    const type = prepared.type === "image/jpg" ? "image/jpeg" : prepared.type;
    if (!ALLOWED_TYPES.includes(type)) {
      setFileError(t("err.file_type"));
      return;
    }
    if (prepared.size > MAX_BYTES) {
      setFileError(t("err.file_too_large"));
      return;
    }
    setFileError(null);
    setFile(prepared);
    setPreviewUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return type.startsWith("image/") ? URL.createObjectURL(prepared) : null;
    });
    if (type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onloadend = () => setBackgroundImage(reader.result as string);
      reader.readAsDataURL(prepared);
    } else {
      setBackgroundImage(null);
    }
  }

  async function onPick(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    if (!picked) return;
    setPreparing(true);
    try {
      acceptFile(await prepareUploadFile(picked));
    } finally {
      setPreparing(false);
    }
  }

  async function loadSample() {
    setLoadingSample(true);
    try {
      const response = await fetch(SAMPLE.path);
      if (!response.ok) throw new Error("failed");
      const blob = await response.blob();
      acceptFile(new File([blob], SAMPLE.fileName, { type: blob.type || "image/png" }));
      setBackgroundImage(SAMPLE.path);
      setInstruction(SAMPLE.instruction);
    } catch {
      toast.error(t("err.generic"));
    } finally {
      setLoadingSample(false);
    }
  }

  function startTemplate(form: BuiltInForm) {
    const filled = fillBuiltInForm(form, locale, {
      fullName: sender.fullName,
      street: sender.street,
      postalCode: sender.postalCode,
      city: sender.city,
    });
    setBackgroundImage(form.imagePath || null);
    setFormTitle(filled.title);
    setFields(filled.fields);
    setSummary(t("guest.templateSummary"));
    setRecipient({ name: "", line1: "", line2: "", email: "" });
    setDemo(false);
    setStep("review");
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

  function buildPrintable(): PrintableForm {
    return {
      sender: {
        name: sender.fullName.trim(),
        street: sender.street.trim(),
        postalCode: sender.postalCode.trim(),
        city: sender.city.trim(),
        country: sender.country,
        email: "",
        phone: "",
        signatureDataUrl: null,
      },
      formTitle: formTitle.trim() || t("guest.formFallbackTitle"),
      fields: fields.filter((f) => f.label.trim()).map((f) => ({
        id: f.id,
        label: f.label.trim(),
        value: f.value.trim(),
        x: (f as FormFieldDto).x,
        y: (f as FormFieldDto).y,
        width: (f as FormFieldDto).width,
        fontSize: (f as FormFieldDto).fontSize,
      })),
      date: formatLetterDate(),
      recipient: {
        name: recipient.name.trim(),
        line1: recipient.line1.trim(),
        line2: recipient.line2.trim(),
      },
      backgroundImage,
      overlayMode: Boolean(backgroundImage),
    };
  }

  async function analyze() {
    if (!file || !senderReady) return;
    setStep("analyzing");
    setAnalysisError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("instruction", instruction);
      body.append("locale", locale);
      body.append(
        "profile",
        JSON.stringify({
          fullName: sender.fullName,
          street: sender.street,
          postalCode: sender.postalCode,
          city: sender.city,
          country: sender.country,
          references: [],
        }),
      );
      const data = await api<FillResponse>("/api/public/fill-form", { method: "POST", body });
      setFormTitle(data.form_title);
      setSummary(data.summary);
      setFields(data.fields);
      setRecipient({
        name: data.recipient_name,
        line1: data.recipient_line1,
        line2: data.recipient_line2,
        email: data.recipient_email,
      });
      setDemo(data.demo);
      setStep("review");
      toast.success(t("guest.done"));
    } catch (error) {
      setAnalysisError(describeError(error, t));
      setStep("upload");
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

  function restart() {
    clearFile();
    setBackgroundImage(null);
    setInstruction("");
    setFields([]);
    setFormTitle("");
    setSummary("");
    setRecipient({ name: "", line1: "", line2: "", email: "" });
    setDemo(false);
    setStep("upload");
  }

  const stepIndex = step === "upload" ? 0 : step === "analyzing" ? 1 : 2;

  return (
    <div className="space-y-6">
      <ol className="grid grid-cols-3 gap-2 sm:gap-3" aria-label={t("common.steps")}>
        {STEPS.map((key, index) => {
          const done = index < stepIndex;
          const active = index === stepIndex;
          return (
            <li
              key={key}
              aria-current={active ? "step" : undefined}
              className={`flex items-center gap-2 rounded-full border px-3 py-2 text-[12px] font-semibold sm:text-sm ${
                active
                  ? "border-[#6f42ec3d] bg-[#f5f3ff] text-accent-deep"
                  : done
                    ? "border-[#1d7a5730] bg-mint text-mint-deep"
                    : "border-line bg-white text-mute"
              }`}
            >
              <span
                className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] ${
                  done ? "bg-mint-deep text-white" : active ? "bg-accent text-white" : "bg-canvas text-mute"
                }`}
              >
                {done ? <Check className="size-3.5" aria-hidden /> : index + 1}
              </span>
              <span className="truncate">{t(key)}</span>
            </li>
          );
        })}
      </ol>

      {step === "review" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <div className="min-w-0 space-y-6 lg:col-span-2">
            {demo ? (
              <p className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
                {t("guest.demoBanner")}
              </p>
            ) : null}

            {!senderReady ? (
              <Card className="space-y-4 border-[#6f42ec33] bg-[#f5f3ff]/70 p-5">
                <div className="flex items-center gap-2">
                  <UserRound className="size-4 text-accent" aria-hidden />
                  <h2 className="text-sm font-semibold text-ink">{t("guest.yourDetails")}</h2>
                </div>
                <p className="text-xs leading-relaxed text-mute">{t("guest.senderNeeded")}</p>
                <div className="grid gap-3">
                  <Input aria-label={t("field.fullName")} placeholder={t("field.fullName")} value={sender.fullName} maxLength={200}
                    onChange={(e) => setSender({ ...sender, fullName: e.target.value })} />
                  <Input aria-label={t("field.street")} placeholder={t("field.street")} value={sender.street} maxLength={200}
                    onChange={(e) => setSender({ ...sender, street: e.target.value })} />
                  <div className="grid grid-cols-2 gap-3">
                    <Input aria-label={t("field.postalCode")} placeholder={t("field.postalCode")} value={sender.postalCode} maxLength={20}
                      onChange={(e) => setSender({ ...sender, postalCode: e.target.value })} />
                    <Input aria-label={t("field.city")} placeholder={t("field.city")} value={sender.city} maxLength={120}
                      onChange={(e) => setSender({ ...sender, city: e.target.value })} />
                  </div>
                </div>
              </Card>
            ) : null}

            <Card className="p-5">
              <p className="eyebrow">{t("guest.summaryLabel")}</p>
              <p className="mt-2 text-sm leading-relaxed text-ink-2">{summary || t("common.none")}</p>
            </Card>

            <Card className="space-y-4 p-5">
              <h2 className="text-base font-semibold text-ink">{t("form.recipientTitle")}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("field.recipientName")} htmlFor="guest-rcp-name" className="sm:col-span-2">
                  <Input id="guest-rcp-name" value={recipient.name} maxLength={200} onChange={(e) => setRecipient({ ...recipient, name: e.target.value })} />
                </Field>
                <Field label={t("field.recipientLine1")} htmlFor="guest-rcp-l1">
                  <Input id="guest-rcp-l1" value={recipient.line1} maxLength={200} onChange={(e) => setRecipient({ ...recipient, line1: e.target.value })} />
                </Field>
                <Field label={t("field.recipientLine2")} htmlFor="guest-rcp-l2">
                  <Input id="guest-rcp-l2" value={recipient.line2} maxLength={200} onChange={(e) => setRecipient({ ...recipient, line2: e.target.value })} />
                </Field>
                <Field label={t("mail.to")} htmlFor="guest-rcp-email" className="sm:col-span-2">
                  <Input id="guest-rcp-email" type="email" value={recipient.email} maxLength={255} onChange={(e) => setRecipient({ ...recipient, email: e.target.value })} placeholder="vermieter@beispiel.de" />
                </Field>
              </div>
            </Card>

            <Card className="space-y-4 p-5">
              <h2 className="text-base font-semibold text-ink">{t("form.fieldsTitle")}</h2>
              <FormFieldsEditor fields={fields} onChange={setFields} />
            </Card>

            <Card className="space-y-3 p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <Button variant="secondary" onClick={() => setEmailOpen(true)} icon={<Mail className="size-4" aria-hidden />}>
                  {t("form.emailButton")}
                </Button>
                <Button variant="primary" loading={busy === "pdf"} onClick={downloadPdf} icon={<FileText className="size-4" aria-hidden />}>
                  {t("form.generatePdf")}
                </Button>
              </div>
              <Button variant="ghost" className="w-full" onClick={restart} icon={<X className="size-4" aria-hidden />}>
                {t("form.restart")}
              </Button>
              <p className="flex items-start gap-2 text-xs leading-relaxed text-mute">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-mint-deep" aria-hidden />
                {t("guest.privacyNote")}
              </p>
            </Card>

            <div className="panel-dark relative overflow-hidden p-5">
              <div className="pointer-events-none absolute -top-12 -right-12 size-36 rounded-full bg-[#6f42ec]/40 blur-2xl" aria-hidden />
              <p className="relative text-sm font-semibold text-white">{t("guest.postalTitle")}</p>
              <p className="relative mt-1.5 text-sm leading-relaxed text-white/70">{t("guest.postalText")}</p>
              <Link
                href="/login?mode=register&next=%2Fgenerator%3Fmode%3Dform"
                className="relative mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold text-ink transition hover:bg-paper"
              >
                {t("guest.postalCta")}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-3">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">{t("form.previewTitle")}</h2>
              <span className="text-xs text-mute">{t("gen.windowHint")}</span>
            </div>
            <div className="lg:sticky lg:top-24">
              <FormA4Preview form={buildPrintable()} />
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <Card className="min-w-0 p-5 sm:p-6 lg:col-span-3">
            {step === "analyzing" ? (
              <div className="flex flex-col items-center py-10 text-center" aria-busy="true">
                <Loader2 className="size-9 animate-spin text-accent" aria-hidden />
                <p className="mt-5 text-lg font-semibold text-ink">{t("form.analyzing")}</p>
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
                  onDrop={(event: DragEvent<HTMLDivElement>) => {
                    event.preventDefault();
                    setDragging(false);
                    const dropped = event.dataTransfer.files?.[0];
                    if (dropped) {
                      setPreparing(true);
                      prepareUploadFile(dropped).then(acceptFile).finally(() => setPreparing(false));
                    }
                  }}
                  className={`group relative flex min-h-60 cursor-pointer flex-col items-center justify-center rounded-[1.35rem] border border-dashed p-6 text-center transition focus-visible:ring-4 focus-visible:ring-[#7c5cf524] focus-visible:outline-none ${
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
                    onChange={onPick}
                    aria-label={t("gen.dropTitle")}
                  />
                  {preparing ? (
                    <Loader2 className="size-8 animate-spin text-accent" aria-hidden />
                  ) : file ? (
                    <div className="flex w-full flex-col items-center gap-4">
                      {previewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={previewUrl} alt="" className="max-h-56 rounded-xl object-contain shadow-md ring-1 ring-slate-900/10" />
                      ) : (
                        <FileText className="size-10 text-rose-500" aria-hidden />
                      )}
                      <p className="max-w-full truncate text-sm font-medium text-ink">{t("gen.selectedFile", { name: file.name })}</p>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          clearFile();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                        {t("gen.removeFile")}
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="grid size-16 place-items-center rounded-2xl bg-white text-accent shadow-sm ring-1 ring-slate-200 transition group-hover:scale-105">
                        <Upload className="size-7" aria-hidden />
                      </div>
                      <p className="mt-5 text-base font-semibold text-ink">{t("gen.dropTitle")}</p>
                      <p className="mt-1.5 max-w-sm text-sm text-mute">{t("form.dropHint")}</p>
                      <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-mute">
                        <ImageIcon className="size-3.5" aria-hidden />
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
                    {loadingSample ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <FileText className="size-3" aria-hidden />}
                    {t("form.sampleMieter")}
                  </button>
                </div>

                <div className="mt-5 rounded-[1.15rem] border border-line bg-paper/80 p-3.5">
                  <p className="text-xs font-semibold text-ink-2">{t("guest.pickForm")}</p>
                  <p className="mt-0.5 text-xs text-mute">{t("guest.pickFormHint")}</p>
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
                  <Field label={t("form.instructionLabel")} htmlFor="guest-instruction">
                    <textarea
                      id="guest-instruction"
                      rows={3}
                      maxLength={1000}
                      value={instruction}
                      onChange={(event) => setInstruction(event.target.value)}
                      placeholder={t("form.instructionPlaceholder")}
                      className="w-full rounded-[0.9rem] border border-line-strong bg-white px-4 py-2.5 text-sm text-ink transition placeholder:text-faint focus:border-accent focus:outline-none focus:ring-4 focus:ring-[#7c5cf524]"
                    />
                  </Field>
                  <Button size="lg" className="w-full" disabled={!file || !senderReady} onClick={analyze} icon={<Sparkles className="size-4" aria-hidden />}>
                    {t("form.analyze")}
                  </Button>
                  {!senderReady ? <p className="text-center text-xs text-mute">{t("guest.senderNeeded")}</p> : null}
                </div>
              </>
            )}
          </Card>

          <div className="min-w-0 space-y-5 lg:col-span-2">
            <Card className="space-y-4 p-5">
              <div className="flex items-center gap-2">
                <UserRound className="size-4 text-accent" aria-hidden />
                <h2 className="text-sm font-semibold text-ink">{t("guest.yourDetails")}</h2>
              </div>
              <div className="grid gap-4">
                <Field label={t("field.fullName")} htmlFor="guest-name">
                  <Input id="guest-name" value={sender.fullName} maxLength={200} autoComplete="name" onChange={(e) => setSender({ ...sender, fullName: e.target.value })} />
                </Field>
                <Field label={t("field.street")} htmlFor="guest-street">
                  <Input id="guest-street" value={sender.street} maxLength={200} autoComplete="street-address" onChange={(e) => setSender({ ...sender, street: e.target.value })} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("field.postalCode")} htmlFor="guest-postal">
                    <Input id="guest-postal" value={sender.postalCode} maxLength={20} autoComplete="postal-code" onChange={(e) => setSender({ ...sender, postalCode: e.target.value })} />
                  </Field>
                  <Field label={t("field.city")} htmlFor="guest-city">
                    <Input id="guest-city" value={sender.city} maxLength={120} autoComplete="address-level2" onChange={(e) => setSender({ ...sender, city: e.target.value })} />
                  </Field>
                </div>
                <Field label={t("field.country")} htmlFor="guest-country">
                  <Select id="guest-country" value={sender.country} onChange={(e) => setSender({ ...sender, country: e.target.value as "NL" | "DE" })}>
                    <option value="NL">{t("common.country.NL")}</option>
                    <option value="DE">{t("common.country.DE")}</option>
                  </Select>
                </Field>
              </div>
              <p className="flex items-start gap-2 text-xs leading-relaxed text-mute">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-mint-deep" aria-hidden />
                {t("guest.privacyNote")}
              </p>
            </Card>
          </div>
        </div>
      )}

      {emailOpen && (
        <EmailModal
          open
          onClose={() => setEmailOpen(false)}
          defaultTo={recipient.email}
          defaultSubject={formTitle || t("guest.formFallbackTitle")}
          defaultText={t("guest.emailBody", { title: formTitle || t("guest.formFallbackTitle") })}
          endpoint="/api/public/send-email"
          senderName={sender.fullName}
          getPdf={async () => {
            const { base64 } = await formPdfBase64(buildPrintable());
            return { base64, filename: `formulier-${slugify(formTitle || "formulier")}.pdf` };
          }}
        />
      )}
    </div>
  );
}
