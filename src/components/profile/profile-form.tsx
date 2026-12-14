"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CloudUpload, PenTool, Plus, RotateCcw, Save, ShieldCheck, Trash2, UserRound, MapPin, Phone, IdCard } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useToast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { Button, Card, Field, IconButton, Input, PageHeader, Select, Skeleton } from "@/components/ui";
import { SignaturePad } from "@/components/profile/signature-pad";
import { PrivacyControls } from "@/components/profile/privacy-controls";
import { useProfile } from "@/hooks/use-profile";
import { api, describeError } from "@/lib/api-client";
import { REFERENCE_SUGGESTIONS, type Profile, type ProfileStorage } from "@/lib/profile/repository";

const REQUIRED_FIELDS: Array<keyof Profile> = ["fullName", "street", "postalCode", "city"];

export function ProfileForm() {
  const { t } = useI18n();
  const { profile, isSample, status, save, reset } = useProfile();
  const [privacyVisible, setPrivacyVisible] = useState(true);
  const [revision, setRevision] = useState(0);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t("nav.sectionMain")} title={t("prof.title")} description={t("prof.subtitle")} />

      {privacyVisible ? (
        <Card className="relative overflow-hidden border-[#6f42ec26] bg-linear-to-br from-[#f5f3ff] via-white to-paper p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent text-white shadow-[0_10px_22px_-12px_#6f42ecaa]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="flex-1">
              <p className="text-sm font-semibold text-ink">{t("privacy.title")}</p>
              <p className="mt-1 text-sm leading-relaxed text-mute">{t("privacy.text")}</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button size="sm" variant="primary" onClick={() => setPrivacyVisible(false)}>
                  {t("privacy.accept")}
                </Button>
                <Link href="/juridisch#privacy" className="text-sm font-semibold text-accent hover:text-accent-deep">
                  {t("prof.privacyLink")}
                </Link>
              </div>
            </div>
          </div>
        </Card>
      ) : null}

      {status === "loading" ? (
        <div className="space-y-5" aria-busy="true">
          <Skeleton className="h-60 rounded-2xl" />
          <Skeleton className="h-60 rounded-2xl" />
        </div>
      ) : (
        <ProfileEditor
          key={`${revision}-${isSample ? "sample" : "stored"}`}
          initial={profile}
          isSample={isSample}
          onSave={save}
          onReset={async () => {
            await reset();
            setRevision((value) => value + 1);
          }}
        />
      )}
    </div>
  );
}

function ProfileEditor({
  initial,
  isSample,
  onSave,
  onReset,
}: {
  initial: Profile;
  isSample: boolean;
  onSave: (profile: Profile) => Promise<ProfileStorage>;
  onReset: () => Promise<void>;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const [form, setForm] = useState<Profile>(initial);
  const [saving, setSaving] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [syncing, setSyncing] = useState(false);

  async function syncToCloud() {
    if (!form.fullName.trim()) {
      toast.error(t("prof.incomplete"));
      return;
    }
    setSyncing(true);
    try {
      await api("/api/profiles", {
        method: "POST",
        json: {
          label: `${form.fullName.trim()} (${form.country})`,
          fullName: form.fullName.trim(),
          street: form.street.trim(),
          postalCode: form.postalCode.trim(),
          city: form.city.trim(),
          country: form.country,
          email: form.email.trim(),
          phone: form.phone.trim(),
          birthDate: form.birthDate.trim(),
          references: form.references
            .map((ref) => ({ ...ref, label: ref.label.trim(), value: ref.value.trim() }))
            .filter((ref) => ref.label || ref.value),
          signatureDataUrl: form.signatureDataUrl ?? null,
        },
      });
      toast.success(t("prof.syncedCloud"));
    } catch (error) {
      toast.error(describeError(error, t));
    } finally {
      setSyncing(false);
    }
  }

  const completed = REQUIRED_FIELDS.filter((field) => String(form[field]).trim().length > 0).length;
  const percent = Math.round((completed / REQUIRED_FIELDS.length) * 100);

  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => setForm((previous) => ({ ...previous, [key]: value }));

  const updateReference = (id: string, patch: Partial<{ label: string; value: string }>) =>
    setForm((previous) => ({
      ...previous,
      references: previous.references.map((ref) => (ref.id === id ? { ...ref, ...patch } : ref)),
    }));

  const addReference = () =>
    setForm((previous) => ({
      ...previous,
      references: [...previous.references, { id: crypto.randomUUID(), label: "", value: "" }],
    }));

  const removeReference = (id: string) =>
    setForm((previous) => ({ ...previous, references: previous.references.filter((ref) => ref.id !== id) }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const storage = await onSave({
        ...form,
        references: form.references
          .map((ref) => ({ ...ref, label: ref.label.trim(), value: ref.value.trim() }))
          .filter((ref) => ref.label || ref.value),
      });
      if (storage === "device") toast.success(t("prof.saved"));
      else toast.info(t("prof.savedTemp"));
    } catch (error) {
      toast.error(describeError(error, t));
    } finally {
      setSaving(false);
    }
  }

  async function confirmReset() {
    setResetting(true);
    try {
      await onReset();
      setResetOpen(false);
      toast.info(t("prof.resetDone"));
    } catch (error) {
      toast.error(describeError(error, t));
    } finally {
      setResetting(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6 pb-28">
      {isSample ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-900">{t("prof.sampleBanner")}</div>
      ) : null}

      <Card className="p-5 sm:p-6">
        <SectionTitle icon={UserRound} title={t("prof.sectionPersonal")} />
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label={t("field.fullName")} htmlFor="fullName" className="sm:col-span-2">
            <Input id="fullName" autoComplete="name" required value={form.fullName} onChange={(event) => set("fullName", event.target.value)} />
          </Field>
          <Field label={t("field.birthDate")} htmlFor="birthDate" hint="dd.mm.jjjj">
            <Input id="birthDate" placeholder="14.03.1984" value={form.birthDate} onChange={(event) => set("birthDate", event.target.value)} />
          </Field>
          <Field label={t("field.country")} htmlFor="country">
            <Select id="country" value={form.country} onChange={(event) => set("country", event.target.value as Profile["country"])}>
              <option value="NL">{t("common.country.NL")}</option>
              <option value="DE">{t("common.country.DE")}</option>
            </Select>
          </Field>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <SectionTitle icon={MapPin} title={t("prof.sectionAddress")} />
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label={t("field.street")} htmlFor="street" className="sm:col-span-2">
            <Input id="street" autoComplete="street-address" required value={form.street} onChange={(event) => set("street", event.target.value)} />
          </Field>
          <Field label={t("field.postalCode")} htmlFor="postalCode">
            <Input id="postalCode" autoComplete="postal-code" required value={form.postalCode} onChange={(event) => set("postalCode", event.target.value)} />
          </Field>
          <Field label={t("field.city")} htmlFor="city">
            <Input id="city" autoComplete="address-level2" required value={form.city} onChange={(event) => set("city", event.target.value)} />
          </Field>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <SectionTitle icon={Phone} title={t("prof.sectionContact")} />
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label={t("field.email")} htmlFor="email">
            <Input id="email" type="email" autoComplete="email" value={form.email} onChange={(event) => set("email", event.target.value)} />
          </Field>
          <Field label={t("field.phone")} htmlFor="phone">
            <Input id="phone" type="tel" autoComplete="tel" value={form.phone} onChange={(event) => set("phone", event.target.value)} />
          </Field>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <SectionTitle icon={IdCard} title={t("prof.sectionReferences")} />
        <p className="mt-2 text-sm text-slate-600">{t("prof.referencesHint")}</p>

        <datalist id="reference-suggestions">
          {REFERENCE_SUGGESTIONS.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>

        <div className="mt-5 space-y-3">
          {form.references.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">{t("prof.refEmpty")}</p>
          ) : null}

          {form.references.map((ref, index) => (
            <div key={ref.id} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] sm:items-end">
              <Field label={t("prof.refLabel")} htmlFor={`ref-label-${index}`}>
                <Input
                  id={`ref-label-${index}`}
                  list="reference-suggestions"
                  placeholder="Steuer-ID"
                  value={ref.label}
                  onChange={(event) => updateReference(ref.id, { label: event.target.value })}
                />
              </Field>
              <Field label={t("prof.refValue")} htmlFor={`ref-value-${index}`}>
                <Input id={`ref-value-${index}`} value={ref.value} onChange={(event) => updateReference(ref.id, { value: event.target.value })} />
              </Field>
              <IconButton label={t("prof.refRemove")} tone="danger" onClick={() => removeReference(ref.id)} className="mb-0.5 justify-self-end sm:justify-self-auto">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            </div>
          ))}
        </div>

        <Button type="button" variant="outline" size="sm" className="mt-5" onClick={addReference} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
          {t("prof.refAdd")}
        </Button>
      </Card>

      <Card className="p-5 sm:p-6">
        <SectionTitle icon={PenTool} title={t("prof.sectionSignature")} />
        <p className="mt-2 text-sm text-slate-600">{t("prof.signatureHint")}</p>
        <div className="mt-4">
          <SignaturePad value={form.signatureDataUrl} onChange={(next) => set("signatureDataUrl", next)} />
        </div>
      </Card>

      <PrivacyControls />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
        <p className="text-slate-600">{t("prof.storageNote")}</p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          loading={syncing}
          onClick={syncToCloud}
          icon={<CloudUpload className="h-4 w-4" aria-hidden="true" />}
        >
          {t("prof.syncCloud")}
        </Button>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/92 backdrop-blur-lg lg:left-72">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between text-xs font-semibold text-ink-2">
              <span>{percent === 100 ? t("prof.complete") : t("prof.incomplete")}</span>
              <span className="tabular-nums text-mute">{completed}/{REQUIRED_FIELDS.length}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-linear-to-r from-[#db2777] via-accent to-[#7c3aed] transition-all" style={{ width: `${percent}%` }} />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 max-sm:[&>button]:px-3 max-sm:[&>button]:text-[13px]">
            <Button type="button" variant="ghost" onClick={() => setResetOpen(true)} icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}>
              {t("prof.reset")}
            </Button>
            <Button type="submit" loading={saving} icon={<Save className="h-4 w-4" aria-hidden="true" />}>
              {t("common.save")}
            </Button>
          </div>
        </div>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title={t("prof.reset")}
        description={t("prof.resetConfirm")}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setResetOpen(false)}>
              {t("dialog.cancelAction")}
            </Button>
            <Button variant="danger" loading={resetting} onClick={confirmReset}>
              {t("dialog.deleteConfirm")}
            </Button>
          </>
        }
      />

    </form>
  );
}

function SectionTitle({ icon: Icon, title }: { icon: typeof UserRound; title: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <h2 className="text-base font-semibold text-slate-950">{title}</h2>
    </div>
  );
}
