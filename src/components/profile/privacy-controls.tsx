"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, ShieldAlert, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useToast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { Button, Card, Field, Input } from "@/components/ui";
import { api, describeError } from "@/lib/api-client";
import { useAppUser } from "@/components/auth/app-session";
import { profileRepository } from "@/lib/profile/repository";

/** AVG/DSGVO self-service: data portability (JSON download) and right to erasure. */
export function PrivacyControls() {
  const { t } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const user = useAppUser();

  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  const keyword = t("privacy.deleteKeyword");
  const demoAccount = user?.email === "demo@postai.app";

  async function exportData() {
    setExporting(true);
    try {
      const data = await api<Record<string, unknown>>("/api/privacy/export");
      const localProfile = user ? await profileRepository.get(user.id, user.email) : null;
      const blob = new Blob([JSON.stringify({ ...data, localKnowledgeProfile: localProfile }, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `postai-export-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success(t("privacy.exportDone"));
    } catch (error) {
      toast.error(describeError(error, t));
    } finally {
      setExporting(false);
    }
  }

  async function deleteAccount() {
    setDeleting(true);
    try {
      await api("/api/privacy/delete", { method: "POST", json: { confirm: confirmText.trim() } });
      if (user) await profileRepository.clear(user.id);
      toast.success(t("privacy.deleteDone"));
      router.replace("/");
      router.refresh();
    } catch (error) {
      toast.error(describeError(error, t));
      setDeleting(false);
    }
  }

  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mint text-mint-deep">
          <Download className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">{t("privacy.exportTitle")}</h2>
          <p className="mt-1 text-sm leading-relaxed text-mute">{t("privacy.exportText")}</p>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        loading={exporting}
        onClick={() => void exportData()}
        icon={<Download className="h-4 w-4" aria-hidden="true" />}
      >
        {t("privacy.exportCta")}
      </Button>

      <div className="border-t border-line pt-5">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#fff1f2] text-[#be123c]">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-ink">{t("privacy.deleteTitle")}</h2>
            <p className="mt-1 text-sm leading-relaxed text-mute">{t("privacy.deleteText")}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="mt-3 !text-[#be123c] hover:!bg-[#fff1f2]"
          disabled={demoAccount}
          onClick={() => {
            setConfirmText("");
            setDeleteOpen(true);
          }}
          icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
        >
          {t("privacy.deleteCta")}
        </Button>
        {demoAccount ? <p className="mt-1.5 text-xs text-faint">{t("privacy.demoProtected")}</p> : null}
        <p className="mt-3 text-xs leading-relaxed text-faint">{t("privacy.rights")}</p>
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={t("privacy.deleteTitle")}
        description={t("privacy.deleteText")}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              loading={deleting}
              disabled={confirmText.trim().toUpperCase() !== keyword}
              onClick={() => void deleteAccount()}
            >
              {t("privacy.deleteCta")}
            </Button>
          </>
        }
      >
        <Field label={t("privacy.deleteConfirmLabel", { keyword })} htmlFor="privacy-delete-confirm">
          <Input
            id="privacy-delete-confirm"
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            placeholder={keyword}
            autoComplete="off"
          />
        </Field>
      </Modal>
    </Card>
  );
}
