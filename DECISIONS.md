# Decisions

## 2026-12-02 — Preserve source and avoid publishing to the wrong repository

- The supplied archive is preserved unchanged and expanded in the local working tree so the application can be audited and tested without losing its provenance.
- `cb-dejager/postai` is the accessible public source mirror, while the owner identified `CollaBrains-eu/postai` as the private canonical repository. Do not push to the public mirror until the owner explicitly confirms it is the intended publication target; current session has no private-repo access.

## 2026-12-02 — Isolated production resources

- PostAI must be a separate Dockploy project with a dedicated PostgreSQL volume and private network. It must not reuse any existing CollaBrains or third-party database, volume, or project.
- The existing attachable `dokploy-network`, Traefik `web`/`websecure` entrypoints, and `letsencrypt` resolver are the verified integration path. No route has been created yet.

## 2026-12-02 — Fail closed for paid/real integrations

- Production must not treat absent Stripe credentials as a successful payment, absent SMTP as delivered e-mail, or absent OpenAI as a real answer for non-demo users.
- Test/demo flows must be unmistakably isolated and must never mutate real orders, credits, or live financial state.
- Production integration secrets belong in protected runtime configuration. Admin-entered Stripe/SMTP secrets are now stored with AES-256-GCM encryption and require a stable `POSTAI_SETTINGS_ENCRYPTION_KEY`; plaintext legacy values are rejected in production. The owner must back up the key securely before enabling these fields with live credentials.

## 2026-12-02 — Clearly label recreated demo-form assets

- The supplied source did not contain image files referenced by the built-in Mieterselbstauskunft flow and its tests. A locally created synthetic form preview and generic test fixture now fill those missing files. The form is watermarked and described as synthetic/non-official; never imply it is an authentic landlord or government form. User-uploaded forms remain on their existing path.

## Pending owner confirmation

- Confirm `postai.collabrains.nl` as the public brand domain.
- Confirm the private GitHub repository is the canonical destination and authorize read/write access securely.
- Confirm the intended initial real-provider setup (OpenAI, Stripe, SMTP) and owner-controlled test accounts; no credentials are requested or stored in this document.
