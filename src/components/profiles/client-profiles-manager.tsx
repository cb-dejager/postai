"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import {
  BookOpenText,
  Building2,
  CloudUpload,
  PenTool,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useToast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { CountryFlag } from "@/components/ui/flags";
import {
  Badge,
  Button,
  Card,
  CountryBadge,
  EmptyState,
  Field,
  IconButton,
  Input,
  PageHeader,
  Select,
  Skeleton,
} from "@/components/ui";
import { SignaturePad } from "@/components/profile/signature-pad";
import { useCollection } from "@/hooks/use-collection";
import { useProfile } from "@/hooks/use-profile";
import { api, describeError } from "@/lib/api-client";
import { REFERENCE_SUGGESTIONS } from "@/lib/profile/repository";
import type { ClientProfileDto, Country, ProfileReferenceDto } from "@/lib/types";

interface ProfileDraft {
  label: string;
  fullName: string;
  street: string;
  postalCode: string;
  city: string;
  country: Country;
  email: string;
  phone: string;
  birthDate: string;
  references: ProfileReferenceDto[];
  signatureDataUrl: string | null;
  isDefault: boolean;
}

const EMPTY_DRAFT: ProfileDraft = {
  label: "",
  fullName: "",
  street: "",
  postalCode: "",
  city: "",
  country: "DE",
  email: "",
  phone: "",
  birthDate: "",
  references: [{ id: "ref-init", label: "Steuer-ID", value: "" }],
  signatureDataUrl: null,
  isDefault: false,
};

type Dialog = { mode: "create" } | { mode: "edit"; item: ClientProfileDto } | null;

export function ClientProfilesManager() {
  const { t } = useI18n();
  const toast = useToast();
  const { items, setItems, status, isLoading, reload } = useCollection<ClientProfileDto>("/api/profiles");
  const localProfile = useProfile();

  const [query, setQuery] = useState("");
  const [countryFilter, setCountryFilter] = useState<"all" | Country>("all");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [form, setForm] = useState<ProfileDraft>(EMPTY_DRAFT);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ClientProfileDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [importing, setImporting] = useState(false);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      if (countryFilter !== "all" && item.country !== countryFilter) return false;
      if (!needle) return true;
      return [
        item.label,
        item.fullName,
        item.city,
        item.email,
        ...item.references.map((ref) => `${ref.label} ${ref.value}`),
      ].some((value) => value.toLowerCase().includes(needle));
    });
  }, [items, query, countryFilter]);

  function openCreate() {
    setForm({
      ...EMPTY_DRAFT,
      references: [{ id: crypto.randomUUID(), label: "Steuer-ID", value: "" }],
      isDefault: items.length === 0,
    });
    setFormError(null);
    setDialog({ mode: "create" });
  }

  function openEdit(item: ClientProfileDto) {
    setForm({
      label: item.label,
      fullName: item.fullName,
      street: item.street,
      postalCode: item.postalCode,
      city: item.city,
      country: item.country,
      email: item.email,
      phone: item.phone,
      birthDate: item.birthDate,
      references: item.references.length > 0 ? item.references : [],
      signatureDataUrl: item.signatureDataUrl,
      isDefault: item.isDefault,
    });
    setFormError(null);
    setDialog({ mode: "edit", item });
  }

  async function importFromLocal() {
    const source = localProfile.profile;
    if (!source.fullName.trim()) {
      toast.error(t("prof.incomplete"));
      return;
    }
    setImporting(true);
    try {
      const created = await api<ClientProfileDto>("/api/profiles", {
        method: "POST",
        json: {
          label: `${source.fullName.trim()} (${source.country})`,
          fullName: source.fullName.trim(),
          street: source.street.trim(),
          postalCode: source.postalCode.trim(),
          city: source.city.trim(),
          country: source.country,
          email: source.email.trim(),
          phone: source.phone.trim(),
          birthDate: source.birthDate.trim(),
          references: source.references,
          signatureDataUrl: source.signatureDataUrl ?? null,
          isDefault: items.length === 0,
        },
      });
      setItems((current) => [created, ...current]);
      toast.success(t("prof.syncedCloud"));
    } catch (error) {
      toast.error(describeError(error, t));
    } finally {
      setImporting(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.label.trim() || !form.fullName.trim()) {
      setFormError(t("common.required"));
      return;
    }

    const payload = {
      label: form.label.trim(),
      fullName: form.fullName.trim(),
      street: form.street.trim(),
      postalCode: form.postalCode.trim(),
      city: form.city.trim(),
      country: form.country,
      email: form.email.trim(),
      phone: form.phone.trim(),
      birthDate: form.birthDate.trim(),
      references: form.references
        .map((ref) => ({ id: ref.id || crypto.randomUUID(), label: ref.label.trim(), value: ref.value.trim() }))
        .filter((ref) => ref.label || ref.value),
      signatureDataUrl: form.signatureDataUrl,
      isDefault: form.isDefault,
    };
    const now = new Date().toISOString();

    if (dialog?.mode === "edit") {
      const target = dialog.item;
      const previous = items;
      setItems((current) =>
        current.map((item) =>
          item.id === target.id
            ? { ...item, ...payload, updatedAt: now }
            : payload.isDefault
              ? { ...item, isDefault: false }
              : item,
        ),
      );
      setDialog(null);
      try {
        const updated = await api<ClientProfileDto>(`/api/profiles/${target.id}`, { method: "PATCH", json: payload });
        setItems((current) => current.map((item) => (item.id === target.id ? updated : item)));
        toast.success(t("clients.updated"));
      } catch (error) {
        setItems(previous);
        toast.error(describeError(error, t));
      }
      return;
    }

    const tempId = `tmp-${crypto.randomUUID()}`;
    setItems((current) => [
      { id: tempId, ...payload, createdAt: now, updatedAt: now },
      ...(payload.isDefault ? current.map((item) => ({ ...item, isDefault: false })) : current),
    ]);
    setDialog(null);
    try {
      const created = await api<ClientProfileDto>("/api/profiles", { method: "POST", json: payload });
      setItems((current) => current.map((item) => (item.id === tempId ? created : item)));
      toast.success(t("clients.created"));
    } catch (error) {
      setItems((current) => current.filter((item) => item.id !== tempId));
      toast.error(describeError(error, t));
    }
  }

  async function setDefault(target: ClientProfileDto) {
    if (target.isDefault) return;
    const previous = items;
    setItems((current) => current.map((item) => ({ ...item, isDefault: item.id === target.id })));
    try {
      await api(`/api/profiles/${target.id}`, { method: "PATCH", json: { isDefault: true } });
      toast.success(t("clients.updated"));
    } catch (error) {
      setItems(previous);
      toast.error(describeError(error, t));
    }
  }

  async function confirmDelete() {
    const target = pendingDelete;
    if (!target) return;
    const previous = items;
    setDeleting(true);
    setItems((current) => current.filter((item) => item.id !== target.id));
    setPendingDelete(null);
    try {
      await api(`/api/profiles/${target.id}`, { method: "DELETE" });
      toast.success(t("clients.deleted"));
    } catch (error) {
      setItems(previous);
      toast.error(describeError(error, t));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("nav.sectionMain")}
        title={t("clients.title")}
        description={t("clients.subtitle")}
        actions={
          <>
            <Button
              variant="outline"
              loading={importing}
              disabled={localProfile.status !== "ready"}
              onClick={importFromLocal}
              icon={<CloudUpload className="h-4 w-4" aria-hidden="true" />}
            >
              {t("clients.importLocal")}
            </Button>
            <Button onClick={openCreate} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
              {t("clients.add")}
            </Button>
          </>
        }
      />

      {items.length > 0 ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input
              className="pl-10"
              placeholder={t("common.search")}
              aria-label={t("common.search")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="inline-flex self-start rounded-full border border-line-strong bg-white p-0.5 text-xs font-semibold" role="group">
            {(["all", "NL", "DE"] as const).map((code) => {
              const title = code === "all" ? t("common.all") : code === "NL" ? "Nederland" : "Deutschland";
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={countryFilter === code}
                  aria-label={title}
                  title={title}
                  onClick={() => setCountryFilter(code)}
                  className={`inline-flex cursor-pointer items-center justify-center rounded-full px-3 py-1.5 transition ${
                    countryFilter === code ? "bg-graphite text-white" : "text-mute hover:text-ink"
                  }`}
                >
                  {code === "all" ? t("common.all") : <CountryFlag country={code} size="sm" />}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {status === "error" ? (
        <EmptyState
          icon={Building2}
          title={t("err.generic")}
          action={
            <Button variant="outline" onClick={() => void reload()} icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}>
              {t("common.retry")}
            </Button>
          }
        />
      ) : isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={t("clients.empty")}
          description={t("clients.emptyText")}
          action={
            <Button onClick={openCreate} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
              {t("clients.add")}
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">{t("common.noResults")}</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const pending = item.id.startsWith("tmp-");
            return (
              <Card
                key={item.id}
                className={`group flex flex-col p-5 transition hover:shadow-md ${pending ? "opacity-70" : ""}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <CountryBadge country={item.country} />
                    {item.isDefault ? (
                      <Badge tone="brand">
                        <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                        {t("clients.defaultBadge")}
                      </Badge>
                    ) : null}
                    {item.signatureDataUrl ? (
                      <Badge tone="success">
                        <PenTool className="h-3 w-3" aria-hidden="true" />
                        {t("clients.hasSignature")}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-0.5">
                    {!item.isDefault ? (
                      <IconButton label={t("clients.setDefault")} onClick={() => setDefault(item)} disabled={pending}>
                        <Star className="h-4 w-4" aria-hidden="true" />
                      </IconButton>
                    ) : null}
                    <IconButton label={t("common.edit")} onClick={() => openEdit(item)} disabled={pending}>
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </IconButton>
                    <IconButton label={t("common.delete")} tone="danger" onClick={() => setPendingDelete(item)} disabled={pending}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </IconButton>
                  </div>
                </div>

                <h2 className="mt-4 truncate text-base font-semibold text-slate-950">{item.label}</h2>
                <p className="truncate text-sm font-medium text-slate-700">{item.fullName}</p>
                <address className="mt-2 space-y-0.5 text-sm not-italic text-slate-500">
                  {item.street ? <p className="truncate">{item.street}</p> : null}
                  {item.postalCode || item.city ? (
                    <p className="truncate">
                      {item.postalCode} {item.city}
                    </p>
                  ) : null}
                </address>

                {item.references.length > 0 ? (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {item.references.slice(0, 3).map((ref) => (
                      <span key={ref.id} className="rounded-md bg-slate-100 px-2 py-1 text-[11px] text-slate-700">
                        <strong className="font-semibold">{ref.label}:</strong> {ref.value}
                      </span>
                    ))}
                    {item.references.length > 3 ? (
                      <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] text-slate-500">
                        +{item.references.length - 3}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                <div className="mt-auto pt-5">
                  <div className="flex items-center gap-2 border-t border-slate-100 pt-4">
                  <Link
                    href={`/generator?profileId=${item.id}`}
                    className="inline-flex h-8.5 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#f5f3ff] px-3 text-xs font-semibold text-accent-deep ring-1 ring-[#6f42ec24] transition hover:bg-accent-soft"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("contacts.writeLetter")}
                  </Link>
                  <Link
                    href={`/sjablonen?profileId=${item.id}`}
                    className="inline-flex h-8.5 flex-1 items-center justify-center gap-1.5 rounded-full border border-line-strong bg-white px-3 text-xs font-semibold text-ink transition hover:border-ink"
                  >
                    <BookOpenText className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("nav.templates")}
                  </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={dialog !== null}
        onClose={() => setDialog(null)}
        title={dialog?.mode === "edit" ? t("clients.editTitle") : t("clients.newTitle")}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setDialog(null)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form="client-profile-form">
              {t("common.save")}
            </Button>
          </>
        }
      >
        <form id="client-profile-form" onSubmit={submit} className="space-y-5">
          <datalist id="client-ref-suggestions">
            {REFERENCE_SUGGESTIONS.map((suggestion) => (
              <option key={suggestion} value={suggestion} />
            ))}
          </datalist>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("clients.label")} htmlFor="cp-label" className="sm:col-span-2" error={formError && !form.label.trim() ? formError : null}>
              <Input
                id="cp-label"
                required
                value={form.label}
                onChange={(event) => setForm({ ...form, label: event.target.value })}
                placeholder={t("clients.labelPlaceholder")}
              />
            </Field>
            <Field label={t("field.fullName")} htmlFor="cp-name" className="sm:col-span-2" error={formError && !form.fullName.trim() ? formError : null}>
              <Input
                id="cp-name"
                required
                value={form.fullName}
                onChange={(event) => setForm({ ...form, fullName: event.target.value })}
              />
            </Field>
            <Field label={t("field.street")} htmlFor="cp-street" className="sm:col-span-2">
              <Input id="cp-street" value={form.street} onChange={(event) => setForm({ ...form, street: event.target.value })} />
            </Field>
            <Field label={t("field.postalCode")} htmlFor="cp-zip">
              <Input id="cp-zip" value={form.postalCode} onChange={(event) => setForm({ ...form, postalCode: event.target.value })} />
            </Field>
            <Field label={t("field.city")} htmlFor="cp-city">
              <Input id="cp-city" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} />
            </Field>
            <Field label={t("field.country")} htmlFor="cp-country">
              <Select id="cp-country" value={form.country} onChange={(event) => setForm({ ...form, country: event.target.value as Country })}>
                <option value="DE">{t("common.country.DE")}</option>
                <option value="NL">{t("common.country.NL")}</option>
              </Select>
            </Field>
            <Field label={t("field.birthDate")} htmlFor="cp-birth">
              <Input id="cp-birth" placeholder="14.03.1984" value={form.birthDate} onChange={(event) => setForm({ ...form, birthDate: event.target.value })} />
            </Field>
            <Field label={t("field.email")} htmlFor="cp-email">
              <Input id="cp-email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
            </Field>
            <Field label={t("field.phone")} htmlFor="cp-phone">
              <Input id="cp-phone" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
            </Field>
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-900">{t("prof.sectionReferences")}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setForm({ ...form, references: [...form.references, { id: crypto.randomUUID(), label: "", value: "" }] })
                }
                icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {t("prof.refAdd")}
              </Button>
            </div>
            {form.references.map((ref) => (
              <div key={ref.id} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
                <Input
                  list="client-ref-suggestions"
                  placeholder={t("prof.refLabel")}
                  value={ref.label}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      references: form.references.map((row) => (row.id === ref.id ? { ...row, label: event.target.value } : row)),
                    })
                  }
                />
                <Input
                  placeholder={t("prof.refValue")}
                  value={ref.value}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      references: form.references.map((row) => (row.id === ref.id ? { ...row, value: event.target.value } : row)),
                    })
                  }
                />
                <IconButton
                  label={t("prof.refRemove")}
                  tone="danger"
                  onClick={() => setForm({ ...form, references: form.references.filter((row) => row.id !== ref.id) })}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </IconButton>
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-slate-200 pt-4">
            <p className="text-sm font-semibold text-slate-900">{t("prof.sectionSignature")}</p>
            <SignaturePad
              value={form.signatureDataUrl}
              onChange={(signatureDataUrl) => setForm((previous) => ({ ...previous, signatureDataUrl }))}
            />
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(event) => setForm({ ...form, isDefault: event.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            {t("clients.setDefault")}
          </label>
        </form>
      </Modal>

      <Modal
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title={t("clients.deleteTitle")}
        description={t("clients.deleteText")}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              {t("dialog.cancelAction")}
            </Button>
            <Button variant="danger" loading={deleting} onClick={confirmDelete}>
              {t("dialog.deleteConfirm")}
            </Button>
          </>
        }
      />
    </div>
  );
}
