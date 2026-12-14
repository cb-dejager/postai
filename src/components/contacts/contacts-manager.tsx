"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import {
  Briefcase,
  Building2,
  HeartPulse,
  Landmark,
  Mail,
  PiggyBank,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
  Pencil,
  type LucideIcon,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/messages";
import { useToast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import {
  Button,
  Card,
  CountryBadge,
  EmptyState,
  Field,
  IconButton,
  Input,
  LinkButton,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { useCollection } from "@/hooks/use-collection";
import { api, describeError } from "@/lib/api-client";
import type { ContactCategory, ContactDto, Country } from "@/lib/types";

const CATEGORY_ICON: Record<ContactCategory, LucideIcon> = {
  tax: Receipt,
  insurance: HeartPulse,
  pension: PiggyBank,
  employer: Briefcase,
  bank: Landmark,
  government: Building2,
  other: Mail,
};

const CATEGORY_LABEL: Record<ContactCategory, MessageKey> = {
  tax: "contacts.cat.tax",
  insurance: "contacts.cat.insurance",
  pension: "contacts.cat.pension",
  employer: "contacts.cat.employer",
  bank: "contacts.cat.bank",
  government: "contacts.cat.government",
  other: "contacts.cat.other",
};

interface ContactForm {
  name: string;
  line1: string;
  line2: string;
  country: Country;
  category: ContactCategory;
  notes: string;
}

const EMPTY_FORM: ContactForm = { name: "", line1: "", line2: "", country: "DE", category: "other", notes: "" };

type Dialog = { mode: "create" } | { mode: "edit"; contact: ContactDto } | null;

export function ContactsManager() {
  const { t } = useI18n();
  const toast = useToast();
  const { items, setItems, status, isLoading, reload } = useCollection<ContactDto>("/api/contacts");

  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [form, setForm] = useState<ContactForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ContactDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((contact) =>
      [contact.name, contact.line1, contact.line2, contact.notes].some((value) => value.toLowerCase().includes(needle)),
    );
  }, [items, query]);

  function openCreate() {
    setForm(EMPTY_FORM);
    setFormError(null);
    setDialog({ mode: "create" });
  }

  function openEdit(contact: ContactDto) {
    setForm({
      name: contact.name,
      line1: contact.line1,
      line2: contact.line2,
      country: contact.country,
      category: contact.category,
      notes: contact.notes,
    });
    setFormError(null);
    setDialog({ mode: "edit", contact });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim() || !form.line1.trim()) {
      setFormError(t("common.required"));
      return;
    }

    const payload = {
      name: form.name.trim(),
      line1: form.line1.trim(),
      line2: form.line2.trim(),
      country: form.country,
      category: form.category,
      notes: form.notes.trim(),
    };
    const now = new Date().toISOString();

    if (dialog?.mode === "edit") {
      const target = dialog.contact;
      const previous = items;
      setItems((current) => current.map((item) => (item.id === target.id ? { ...item, ...payload, updatedAt: now } : item)));
      setDialog(null);
      try {
        const updated = await api<ContactDto>(`/api/contacts/${target.id}`, { method: "PATCH", json: payload });
        setItems((current) => current.map((item) => (item.id === target.id ? updated : item)));
        toast.success(t("contacts.updated"));
      } catch (error) {
        setItems(previous);
        toast.error(describeError(error, t));
      }
      return;
    }

    // Create: show the contact immediately with a temporary id, then swap in the real row.
    const tempId = `tmp-${crypto.randomUUID()}`;
    setItems((current) => [{ id: tempId, ...payload, createdAt: now, updatedAt: now }, ...current]);
    setDialog(null);
    try {
      const created = await api<ContactDto>("/api/contacts", { method: "POST", json: payload });
      setItems((current) => current.map((item) => (item.id === tempId ? created : item)));
      toast.success(t("contacts.created"));
    } catch (error) {
      setItems((current) => current.filter((item) => item.id !== tempId));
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
      await api(`/api/contacts/${target.id}`, { method: "DELETE" });
      toast.success(t("contacts.deleted"));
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
        title={t("contacts.title")}
        description={t("contacts.subtitle")}
        actions={
          <Button onClick={openCreate} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
            {t("contacts.add")}
          </Button>
        }
      />

      {items.length > 0 ? (
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input
            className="pl-10"
            placeholder={t("common.search")}
            aria-label={t("common.search")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      ) : null}

      {status === "error" ? (
        <EmptyState
          icon={Users}
          title={t("err.generic")}
          action={
            <Button variant="outline" onClick={() => void reload()} icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}>
              {t("common.retry")}
            </Button>
          }
        />
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-48 rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t("contacts.empty")}
          description={t("contacts.emptyText")}
          action={
            <Button onClick={openCreate} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
              {t("contacts.add")}
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">{t("common.noResults")}</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((contact) => {
            const Icon = CATEGORY_ICON[contact.category];
            const pending = contact.id.startsWith("tmp-");
            return (
              <Card
                key={contact.id}
                className={`flex min-w-0 flex-col p-5 transition hover:shadow-md ${pending ? "opacity-70" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="flex items-center gap-1">
                    <IconButton label={t("common.edit")} onClick={() => openEdit(contact)} disabled={pending}>
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </IconButton>
                    <IconButton label={t("common.delete")} tone="danger" onClick={() => setPendingDelete(contact)} disabled={pending}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </IconButton>
                  </div>
                </div>

                <h3 className="mt-4 truncate font-semibold text-slate-950">{contact.name}</h3>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{t(CATEGORY_LABEL[contact.category])}</p>

                <address className="mt-3 space-y-0.5 text-sm not-italic text-slate-600">
                  <p className="truncate">{contact.line1}</p>
                  {contact.line2 ? <p className="truncate">{contact.line2}</p> : null}
                </address>

                {contact.notes ? (
                  <p className="mt-3 line-clamp-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">{contact.notes}</p>
                ) : null}

                <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                  <CountryBadge country={contact.country} />
                  <Link
                    href={`/generator?contact=${contact.id}`}
                    aria-disabled={pending}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#f5f3ff] px-3 text-xs font-semibold text-accent-deep ring-1 ring-[#6f42ec24] transition hover:bg-accent-soft"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("contacts.writeLetter")}
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={dialog !== null}
        onClose={() => setDialog(null)}
        title={dialog?.mode === "edit" ? t("contacts.editTitle") : t("contacts.newTitle")}
        footer={
          <>
            <Button variant="outline" onClick={() => setDialog(null)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form="contact-form">
              {t("common.save")}
            </Button>
          </>
        }
      >
        <form id="contact-form" onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={t("field.recipientName")} htmlFor="contact-name" className="sm:col-span-2" error={formError && !form.name.trim() ? formError : null}>
            <Input id="contact-name" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Belastingdienst Toeslagen" />
          </Field>
          <Field label={t("field.street")} htmlFor="contact-line1" className="sm:col-span-2" error={formError && !form.line1.trim() ? formError : null}>
            <Input id="contact-line1" required value={form.line1} onChange={(event) => setForm({ ...form, line1: event.target.value })} />
          </Field>
          <Field label={`${t("field.postalCode")} / ${t("field.city")}`} htmlFor="contact-line2" className="sm:col-span-2">
            <Input id="contact-line2" value={form.line2} onChange={(event) => setForm({ ...form, line2: event.target.value })} placeholder="6401 DJ Heerlen" />
          </Field>
          <Field label={t("field.country")} htmlFor="contact-country">
            <Select id="contact-country" value={form.country} onChange={(event) => setForm({ ...form, country: event.target.value as Country })}>
              <option value="NL">{t("common.country.NL")}</option>
              <option value="DE">{t("common.country.DE")}</option>
            </Select>
          </Field>
          <Field label={t("field.category")} htmlFor="contact-category">
            <Select
              id="contact-category"
              value={form.category}
              onChange={(event) => setForm({ ...form, category: event.target.value as ContactCategory })}
            >
              {(Object.keys(CATEGORY_LABEL) as ContactCategory[]).map((key) => (
                <option key={key} value={key}>
                  {t(CATEGORY_LABEL[key])}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("field.notes")} htmlFor="contact-notes" className="sm:col-span-2">
            <Textarea id="contact-notes" rows={3} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          </Field>
        </form>
      </Modal>

      <Modal
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title={t("contacts.deleteTitle")}
        description={t("contacts.deleteText")}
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
