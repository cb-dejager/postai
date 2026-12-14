from pathlib import Path
p = Path("src/components/letters/letter-detail.tsx")
s = p.read_text()

def rep(old, new):
    global s
    assert old in s, "CONTEXT NOT FOUND: " + old[:80]
    s = s.replace(old, new, 1)

rep(
'Copy, Download, FileText, Printer, Send,',
'Copy, Download, FileText, Mail, Printer, Send,')
rep(
'import { DinA4Preview } from "@/components/letters/din-a4-preview";',
'import { DinA4Preview } from "@/components/letters/din-a4-preview";\nimport { FormA4Preview } from "@/components/forms/form-a4-preview";\nimport { FormFieldsEditor, type EditableFormField } from "@/components/forms/form-fields-editor";\nimport { EmailModal } from "@/components/forms/email-modal";')
rep(
'import { downloadLetterPdf } from "@/lib/pdf/din5008-pdf";',
'import { downloadLetterPdf } from "@/lib/pdf/din5008-pdf";\nimport { downloadFormPdf, formPdfBase64, renderFormBody } from "@/lib/pdf/form-pdf";')
rep(
'  const [draft, setDraft] = useState<LetterContent | null>(null);',
'  const [draft, setDraft] = useState<LetterContent | null>(null);\n  const [fields, setFields] = useState<EditableFormField[]>([]);\n  const [recipientEmail, setRecipientEmail] = useState("");\n  const [emailOpen, setEmailOpen] = useState(false);')
rep(
'''      setTitle(data.title);
      setLoadState("ready");
    } catch (error) {
      setLoadState(error instanceof ApiError && error.code === "not_found" ? "notfound" : "error");
    }
  }, [id]);''',
'''      setTitle(data.title);
      setFields(data.formFields ?? []);
      setRecipientEmail(data.recipientEmail ?? "");
      setLoadState("ready");
    } catch (error) {
      setLoadState(error instanceof ApiError && error.code === "not_found" ? "notfound" : "error");
    }
  }, [id]);')
rep(
'''        setTitle(data.title);
        setLoadState("ready");''',
'''        setTitle(data.title);
        setFields(data.formFields ?? []);
        setRecipientEmail(data.recipientEmail ?? "");
        setLoadState("ready");''')
rep(
'|| JSON.stringify(draft) !== JSON.stringify(pickContent(letter)));',
'|| JSON.stringify(draft) !== JSON.stringify(pickContent(letter)) || (letter.kind === "form" && (recipientEmail !== (letter.recipientEmail ?? "") || JSON.stringify(fields) !== JSON.stringify(letter.formFields ?? []))));')
rep(
'    const patch = { ...draft, senderProfileId: senders.profileId, title: title.trim() || letter.title, ...extra };',
'''    const cleaned = fields.filter((f) => f.label.trim()).map((f) => ({ id: f.id, label: f.label.trim(), value: f.value.trim() }));
    const patch = letter.kind === "form"
      ? { ...draft, senderProfileId: senders.profileId, title: title.trim() || letter.title, formFields: cleaned, recipientEmail: recipientEmail.trim(), body: renderFormBody(title.trim() || letter.title, cleaned), ...extra }
      : { ...draft, senderProfileId: senders.profileId, title: title.trim() || letter.title, ...extra };''')
rep(
'''  async function downloadPdf() {
    if (!draft) return;''',
'''  const formPrintable = letter && draft ? {
    sender: senders.sender,
    formTitle: title || letter.title,
    reference: draft.reference,
    fields: fields.filter((f) => f.label.trim()).map((f) => ({ label: f.label.trim(), value: f.value.trim() })),
    date: formatLetterDate(),
    recipient: { name: draft.recipientName, line1: draft.recipientLine1, line2: draft.recipientLine2 },
  } : null;

  async function downloadPdf() {
    if (!draft || !letter) return;''')
rep(
'''    try {
      await downloadLetterPdf(
        { sender: senders.sender, content: draft, date: formatLetterDate() },
        `brief-${slugify(title || draft.subject || "brief")}.pdf`,
        showFoldMarks,
      );
      toast.success(t("gen.pdfReady"));''',
'''    try {
      if (letter.kind === "form" && formPrintable) {
        await downloadFormPdf(formPrintable, `formulier-${slugify(title || "formulier")}.pdf`);
      } else {
        await downloadLetterPdf(
          { sender: senders.sender, content: draft, date: formatLetterDate() },
          `brief-${slugify(title || draft.subject || "brief")}.pdf`,
          showFoldMarks,
        );
      }
      toast.success(t("gen.pdfReady"));''')
rep(
'            <LetterFields value={draft} onChange={setDraft} disabled={busy !== null} />',
'''            {letter.kind === "form" ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t("field.recipientName")} htmlFor="detail-form-rcp-name">
                    <Input id="detail-form-rcp-name" value={draft.recipientName} onChange={(e) => setDraft({ ...draft, recipientName: e.target.value })} maxLength={200} disabled={busy !== null} />
                  </Field>
                  <Field label={t("mail.to")} htmlFor="detail-form-rcp-email">
                    <Input id="detail-form-rcp-email" type="email" value={recipientEmail} onChange={(e) => setRecipientEmail(e.target.value)} maxLength={255} disabled={busy !== null} />
                  </Field>
                  <Field label={t("field.recipientLine1")} htmlFor="detail-form-rcp-l1">
                    <Input id="detail-form-rcp-l1" value={draft.recipientLine1} onChange={(e) => setDraft({ ...draft, recipientLine1: e.target.value })} maxLength={200} disabled={busy !== null} />
                  </Field>
                  <Field label={t("field.recipientLine2")} htmlFor="detail-form-rcp-l2">
                    <Input id="detail-form-rcp-l2" value={draft.recipientLine2} onChange={(e) => setDraft({ ...draft, recipientLine2: e.target.value })} maxLength={200} disabled={busy !== null} />
                  </Field>
                </div>
                <FormFieldsEditor fields={fields} onChange={setFields} disabled={busy !== null} />
              </>
            ) : (
              <LetterFields value={draft} onChange={setDraft} disabled={busy !== null} />
            )}''')
rep(
'''              {t("common.downloadPdf")}
            </Button>''',
'''              {t("common.downloadPdf")}
            </Button>
            {letter.kind === "form" ? (
              <Button
                variant="secondary"
                disabled={!senders.ready || busy !== null}
                onClick={() => setEmailOpen(true)}
                icon={<Mail className="h-4 w-4" aria-hidden="true" />}
              >
                {t("form.emailButton")}
              </Button>
            ) : null}''')
rep(
'''            ) : <DinA4Preview letter={letterForPreview} showWindow={showWindow} showFoldMarks={showFoldMarks} />}''',
'''            ) : letter.kind === "form" && formPrintable ? (
              <FormA4Preview form={formPrintable} />
            ) : (
              <DinA4Preview letter={letterForPreview} showWindow={showWindow} showFoldMarks={showFoldMarks} />
            )}''')
rep(
'''      <Modal
        open={deleteOpen}''',
'''      <EmailModal
        open={emailOpen && letter.kind === "form" && formPrintable !== null}
        onClose={() => setEmailOpen(false)}
        defaultTo={recipientEmail || senders.sender.email}
        defaultSubject={title || letter.title}
        defaultText={t("form.emailDefaultText", { title: title || letter.title })}
        letterId={id}
        getPdf={async () => formPdfBase64(formPrintable!)}
      />

      <Modal
        open={deleteOpen}''')

p.write_text(s)
print("letter-detail form branch applied")
