import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { clientProfiles, contacts, letters, orders, users } from "@/db/schema";
import { seedDemoAgenda } from "@/lib/agenda/demo";
import { hashPassword } from "@/lib/auth/password";
import {
  CURRENCY,
  carrierForCountry,
  shippingAmountCents,
} from "@/lib/pricing";
import { isProduction } from "@/lib/provider-errors";
import type {
  ContactCategory,
  Country,
  LetterStatus,
  OrderSnapshot,
  OrderStatus,
  SenderInfo,
  ShippingMethod,
} from "@/lib/types";

/**
 * Demo workspace so the app feels alive on first load.
 * Initializes the example workspace even when registration preceded the first demo login. Password for every demo account: demo1234
 */

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const DEMO_PASSWORD = "demo1234";

interface SeedContact {
  name: string;
  line1: string;
  line2: string;
  country: Country;
  category: ContactCategory;
  notes?: string;
}

interface SeedLetter {
  key: string;
  title: string;
  status: LetterStatus;
  daysAgo: number;
  recipient: [string, string, string];
  subject: string;
  reference: string;
  body: string;
  summary: string;
  sourceKind?: "image" | "pdf" | "none";
  sourceFileName?: string;
  instruction?: string;
}

interface SeedOrder {
  letterKey: string;
  method: ShippingMethod;
  status: OrderStatus;
  daysAgo: number;
  paidDaysAgo?: number;
  sentDaysAgo?: number;
  paymentMethod?: string;
  tracking?: string;
}

interface SeedUser {
  name: string;
  email: string;
  plan: "free" | "pro";
  sender: SenderInfo;
  contacts: SeedContact[];
  letters: SeedLetter[];
  orders: SeedOrder[];
}

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000);

const jan: SeedUser = {
  name: "Jan de Vries",
  email: "demo@postai.app",
  plan: "free",
  sender: {
    name: "Jan de Vries",
    street: "Lindenstraße 14",
    postalCode: "52064",
    city: "Aachen",
    country: "DE",
    email: "jan.devries@example.com",
    phone: "+49 241 555 0148",
  },
  contacts: [
    {
      name: "Finanzamt Aachen-Innenstadt",
      line1: "Lothringerstraße 44",
      line2: "52070 Aachen",
      country: "DE",
      category: "tax",
      notes: "Steuernummer 201/5043/1234",
    },
    {
      name: "Belastingdienst Toeslagen",
      line1: "Postbus 2865",
      line2: "6401 DJ Heerlen",
      country: "NL",
      category: "government",
    },
    {
      name: "Deutsche Rentenversicherung Bund",
      line1: "Ruhrstraße 2",
      line2: "10709 Berlin",
      country: "DE",
      category: "pension",
    },
    {
      name: "CZ Zorgverzekeraar",
      line1: "Postbus 2000",
      line2: "4800 CA Breda",
      country: "NL",
      category: "insurance",
    },
    {
      name: "Familienkasse Düsseldorf",
      line1: "Postfach 10 12 34",
      line2: "40003 Düsseldorf",
      country: "DE",
      category: "government",
    },
    {
      name: "Müller Logistik GmbH",
      line1: "Industriestraße 8",
      line2: "52072 Aachen",
      country: "DE",
      category: "employer",
      notes: "Personalabteilung",
    },
  ],
  letters: [
    {
      key: "steuer",
      title: "Bezwaar Steuerbescheid 2025",
      status: "draft",
      daysAgo: 0.5,
      recipient: [
        "Finanzamt Aachen-Innenstadt",
        "Lothringerstraße 44",
        "52070 Aachen",
      ],
      subject: "Einspruch gegen den Einkommensteuerbescheid 2025",
      reference: "Steuernummer 201/5043/1234",
      body: "Sehr geehrte Damen und Herren,\n\nhiermit lege ich fristgerecht Einspruch gegen den Einkommensteuerbescheid 2025 vom 14. März 2026 ein.\n\nDie Begründung, insbesondere zu meinen Werbungskosten aus der grenzüberschreitenden Tätigkeit, reiche ich bis zum 30. April 2026 nach.\n\nBitte bestätigen Sie den Eingang dieses Schreibens.\n\nMit freundlichen Grüßen\n\nJan de Vries",
      summary:
        "Het Finanzamt heeft de aanslag 2025 vastgesteld. Jan maakt binnen de termijn bezwaar en levert de onderbouwing uiterlijk 30 april aan.",
      sourceKind: "pdf",
      sourceFileName: "steuerbescheid-2025.pdf",
    },
    {
      key: "toeslag",
      title: "Zorgtoeslag herzien 2026",
      status: "ordered",
      daysAgo: 3,
      recipient: [
        "Belastingdienst Toeslagen",
        "Postbus 2865",
        "6401 DJ Heerlen",
      ],
      subject: "Verzoek om herziening van de zorgtoeslag 2026",
      reference: "BSN 123456782",
      body: "Geachte heer/mevrouw,\n\nHierbij verzoek ik u de zorgtoeslag voor 2026 te herzien. Mijn inkomen is per 1 januari 2026 gewijzigd doordat ik werk als grensarbeider in Duitsland.\n\nDe loonstroken en de werkgeversverklaring stuur ik op verzoek direct toe.\n\nMet vriendelijke groet,\n\nJan de Vries",
      summary:
        "De Belastingdienst herziet de zorgtoeslag niet automatisch. Jan vraagt om herziening met een werkgeversverklaring als bewijs.",
      sourceKind: "image",
      sourceFileName: "brief-toeslagen.jpg",
    },
    {
      key: "kuendigung",
      title: "Kündigung Mobilfunkvertrag",
      status: "ordered",
      daysAgo: 4,
      recipient: [
        "Kabel & Mobil Rheinland GmbH",
        "Kundenservice – Kündigung",
        "50667 Köln",
      ],
      subject: "Kündigung Vertrag Nr. 4411-889",
      reference: "Kundennummer KN-483920",
      body: "Sehr geehrte Damen und Herren,\n\nhiermit kündige ich meinen Mobilfunkvertrag mit der Vertragsnummer 4411-889 fristgerecht zum nächstmöglichen Termin.\n\nBitte bestätigen Sie mir die Kündigung schriftlich und teilen Sie mir das genaue Vertragsende mit.\n\nMit freundlichen Grüßen\n\nJan de Vries",
      summary:
        "Jan zegt zijn mobiele abonnement op met vermelding van het contractnummer en vraagt om schriftelijke bevestiging.",
      sourceKind: "none",
      instruction: "Zeg dit contract op per 1 juli",
    },
    {
      key: "familie",
      title: "Nachweis Kindergeld 2026",
      status: "ready",
      daysAgo: 1,
      recipient: [
        "Familienkasse Düsseldorf",
        "Postfach 10 12 34",
        "40003 Düsseldorf",
      ],
      subject: "Nachweis über den Kindergeldanspruch 2026",
      reference: "Kindergeld-Nr. 61/1234567",
      body: "Sehr geehrte Damen und Herren,\n\nanbei übersende ich Ihnen die gewünschten Nachweise zur Fortsetzung meines Kindergeldanspruchs für das Jahr 2026.\n\nFür Rückfragen stehe ich Ihnen gerne zur Verfügung.\n\nMit freundlichen Grüßen\n\nJan de Vries",
      summary:
        "De Familienkasse vraagt om nachweis van de opleiding. Jan stuurt de bewijzen mee en blijft bereikbaar voor vragen.",
      sourceKind: "pdf",
      sourceFileName: "anforderung-familienkasse.pdf",
    },
    {
      key: "aufenthalt",
      title: "Meldebescheinigung Aachen",
      status: "sent",
      daysAgo: 12,
      recipient: [
        "Stadt Aachen – Bürgerbüro",
        "Johannes-Paul-II.-Straße 1",
        "52064 Aachen",
      ],
      subject: "Antrag auf Meldebescheinigung",
      reference: "Vorgang 2026-0457",
      body: "Sehr geehrte Damen und Herren,\n\nich bitte um die Ausstellung einer aktuellen Meldebescheinigung für meinen Wohnsitz Lindenstraße 14, 52064 Aachen.\n\nMit freundlichen Grüßen\n\nJan de Vries",
      summary:
        "Jan vraagt een actuele meldingsbescheiding aan voor zijn woonadres in Aachen.",
      sourceKind: "none",
    },
    {
      key: "rente",
      title: "Rentenauskunft anfordern",
      status: "sent",
      daysAgo: 22,
      recipient: [
        "Deutsche Rentenversicherung Bund",
        "Ruhrstraße 2",
        "10709 Berlin",
      ],
      subject: "Antrag auf Kontenklärung und Rentenauskunft",
      reference: "Versicherungsnummer 12 010184 V 001",
      body: "Sehr geehrte Damen und Herren,\n\nhiermit beantrage ich eine Rentenauskunft sowie die Klärung meines Versicherungskontos, insbesondere für Beschäftigungszeiten in den Niederlanden.\n\nMit freundlichen Grüßen\n\nJan de Vries",
      summary:
        "Jan vraagt om een rentenauskunft en een klaring van zijn verzekeringsrekening, inclusief periodes in Nederland.",
      sourceKind: "none",
    },
  ],
  orders: [
    {
      letterKey: "aufenthalt",
      method: "standard",
      status: "sent",
      daysAgo: 9,
      paidDaysAgo: 9,
      sentDaysAgo: 7,
      paymentMethod: "ideal",
      tracking: "RR123456789DE",
    },
    {
      letterKey: "rente",
      method: "registered",
      status: "sent",
      daysAgo: 20,
      paidDaysAgo: 20,
      sentDaysAgo: 18,
      paymentMethod: "card",
      tracking: "RR987654321DE",
    },
    {
      letterKey: "kuendigung",
      method: "standard",
      status: "paid",
      daysAgo: 1,
      paidDaysAgo: 1,
      paymentMethod: "paypal",
    },
    {
      letterKey: "toeslag",
      method: "standard",
      status: "pending_payment",
      daysAgo: 0.1,
    },
  ],
};

const lisa: SeedUser = {
  name: "Lisa Hartmann",
  email: "lisa.hartmann@example.de",
  plan: "pro",
  sender: {
    name: "Lisa Hartmann",
    street: "Kaiserstraße 77",
    postalCode: "47051",
    city: "Duisburg",
    country: "DE",
    email: "lisa.hartmann@example.de",
    phone: "+49 203 555 0192",
  },
  contacts: [
    {
      name: "Finanzamt Duisburg-Süd",
      line1: "Schwanenmarkt 5",
      line2: "47049 Duisburg",
      country: "DE",
      category: "tax",
    },
    {
      name: "Krankenkasse Nordrhein",
      line1: "Postfach 100 200",
      line2: "40002 Düsseldorf",
      country: "DE",
      category: "insurance",
    },
  ],
  letters: [
    {
      key: "elterngeld",
      title: "Elterngeld Plus Antrag",
      status: "sent",
      daysAgo: 14,
      recipient: [
        "Elterngeldstelle Duisburg",
        "Königstraße 49",
        "47051 Duisburg",
      ],
      subject: "Antrag auf Elterngeld Plus",
      reference: "Aktenzeichen EG-2026-118",
      body: "Sehr geehrte Damen und Herren,\n\nhiermit beantrage ich Elterngeld Plus für den Zeitraum ab dem 1. März 2026. Die Geburtsurkunde und die Arbeitgeberbescheinigung füge ich bei.\n\nMit freundlichen Grüßen\n\nLisa Hartmann",
      summary: "Lisa vraagt Elterngeld Plus aan vanaf 1 maart met bijlagen.",
      sourceKind: "pdf",
      sourceFileName: "elterngeld-antrag.pdf",
    },
    {
      key: "bussgeld",
      title: "Widerspruch Bußgeldbescheid",
      status: "ordered",
      daysAgo: 0.5,
      recipient: [
        "Stadt Duisburg – Bußgeldstelle",
        "Postfach 10 10 10",
        "47010 Duisburg",
      ],
      subject: "Einspruch gegen den Bußgeldbescheid",
      reference: "Az. 32.4-778/26",
      body: "Sehr geehrte Damen und Herren,\n\nhiermit lege ich Einspruch gegen den Bußgeldbescheid vom 3. April 2026 ein. Der Messzeitpunkt ist aus meiner Sicht nicht nachvollziehbar; ich bitte um Einsicht in das Messprotokoll.\n\nMit freundlichen Grüßen\n\nLisa Hartmann",
      summary:
        "Lisa legt binnen de termijn bezwaar aan tegen de boete en vraagt om inzage in het meetprotocol.",
      sourceKind: "image",
      sourceFileName: "bussgeld.png",
    },
    {
      key: "fitness",
      title: "Kündigung Fitnessstudio",
      status: "draft",
      daysAgo: 6,
      recipient: ["FitStudio Duisburg GmbH", "Kuhstraße 2", "47051 Duisburg"],
      subject: "Kündigung meines Mitgliedschaftsvertrags",
      reference: "Mitgliedsnummer 88213",
      body: "Sehr geehrte Damen und Herren,\n\nhiermit kündige ich meine Mitgliedschaft fristgerecht zum nächstmöglichen Termin.\n\nMit freundlichen Grüßen\n\nLisa Hartmann",
      summary:
        "Lisa zegt haar fitnesslidmaatschap op met vermelding van het lidnummer.",
      sourceKind: "none",
    },
  ],
  orders: [
    {
      letterKey: "elterngeld",
      method: "standard",
      status: "sent",
      daysAgo: 12,
      paidDaysAgo: 12,
      sentDaysAgo: 10,
      paymentMethod: "sepa_debit",
      tracking: "RR555123456DE",
    },
    {
      letterKey: "bussgeld",
      method: "registered",
      status: "paid",
      daysAgo: 0.5,
      paidDaysAgo: 0.5,
      paymentMethod: "ideal",
    },
  ],
};

const mark: SeedUser = {
  name: "Mark Peeters",
  email: "mark.peeters@example.nl",
  plan: "free",
  sender: {
    name: "Mark Peeters",
    street: "Kerkstraat 8",
    postalCode: "6211 AB",
    city: "Maastricht",
    country: "NL",
    email: "mark.peeters@example.nl",
    phone: "+31 6 1234 5678",
  },
  contacts: [
    {
      name: "Gemeente Maastricht",
      line1: "Postbus 1",
      line2: "6200 MD Maastricht",
      country: "NL",
      category: "government",
    },
    {
      name: "Belastingdienst Invordering",
      line1: "Postbus 2865",
      line2: "6401 DJ Heerlen",
      country: "NL",
      category: "tax",
    },
    {
      name: "Finanzamt Aachen-Innenstadt",
      line1: "Lothringerstraße 44",
      line2: "52070 Aachen",
      country: "DE",
      category: "tax",
      notes: "Voor grensoverschrijdende aangifte",
    },
  ],
  letters: [
    {
      key: "uitstel",
      title: "Verzoek uitstel betaling",
      status: "sent",
      daysAgo: 8,
      recipient: [
        "Belastingdienst Invordering",
        "Postbus 2865",
        "6401 DJ Heerlen",
      ],
      subject: "Verzoek om uitstel van betaling",
      reference: "Kenmerk 9023.441.2",
      body: "Geachte heer/mevrouw,\n\nHierbij verzoek ik om uitstel van betaling van de aanslag inkomstenbelasting tot 1 juli 2026. Mijn inkomen is de afgelopen maanden tijdelijk gedaald.\n\nMet vriendelijke groet,\n\nMark Peeters",
      summary:
        "Mark vraagt uitstel van betaling van de aanslag inkomstenbelasting tot 1 juli 2026 omdat zijn inkomen tijdelijk is gedaald.",
      sourceKind: "pdf",
      sourceFileName: "aanmaning-belastingdienst.pdf",
    },
    {
      key: "sportschool",
      title: "Opzegging sportschool",
      status: "ordered",
      daysAgo: 2,
      recipient: ["Fitness Center Vaals", "Grenzstraat 3", "6291 AA Vaals"],
      subject: "Opzegging van mijn abonnement",
      reference: "Lidnummer 5520",
      body: "Geachte heer/mevrouw,\n\nHierbij zeg ik mijn abonnement op tegen de eerstvolgende mogelijke datum op. Graag een schriftelijke bevestiging.\n\nMet vriendelijke groet,\n\nMark Peeters",
      summary:
        "Mark zegt zijn sportabonnement op en vraagt om schriftelijke bevestiging.",
      sourceKind: "none",
    },
    {
      key: "kinderopvang",
      title: "Kinderopvangtoeslag 2026",
      status: "ready",
      daysAgo: 0.3,
      recipient: [
        "Belastingdienst Toeslagen",
        "Postbus 2865",
        "6401 DJ Heerlen",
      ],
      subject: "Wijziging kinderopvangtoeslag",
      reference: "BSN 987654321",
      body: "Geachte heer/mevrouw,\n\nVanaf 1 mei 2026 wijzigen de opvanguren van ons kind. Ik verzoek u de kinderopvangtoeslag hierop aan te passen.\n\nMet vriendelijke groet,\n\nMark Peeters",
      summary:
        "Mark meldt een wijziging van de opvanguren en vraagt om aanpassing van de kinderopvangtoeslag.",
      sourceKind: "image",
      sourceFileName: "toeslagen-brief.jpg",
    },
  ],
  orders: [
    {
      letterKey: "uitstel",
      method: "standard",
      status: "sent",
      daysAgo: 7,
      paidDaysAgo: 7,
      sentDaysAgo: 5,
      paymentMethod: "ideal",
      tracking: "3SMWPB123456789NL",
    },
    {
      letterKey: "sportschool",
      method: "registered",
      status: "paid",
      daysAgo: 2,
      paidDaysAgo: 2,
      paymentMethod: "ideal",
    },
  ],
};

const DEMO_USERS: SeedUser[] = [jan, lisa, mark];

async function seedUser(
  tx: DbTransaction,
  spec: SeedUser,
  passwordHash: string,
): Promise<void> {
  const [user] = await tx
    .insert(users)
    .values({
      name: spec.name,
      email: spec.email,
      passwordHash,
      plan: spec.plan,
      createdAt: daysAgo(40),
    })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  if (!user) return;

  if (spec.contacts.length > 0) {
    await tx.insert(contacts).values(
      spec.contacts.map((contact) => ({
        userId: user.id,
        name: contact.name,
        line1: contact.line1,
        line2: contact.line2,
        country: contact.country,
        category: contact.category,
        notes: contact.notes ?? "",
        createdAt: daysAgo(30),
        updatedAt: daysAgo(30),
      })),
    );
  }

  const letterIds = new Map<string, string>();
  for (const letter of spec.letters) {
    const created = daysAgo(letter.daysAgo);
    const [row] = await tx
      .insert(letters)
      .values({
        userId: user.id,
        title: letter.title,
        sourceKind: letter.sourceKind ?? "none",
        sourceFileName: letter.sourceFileName ?? null,
        extraInstruction: letter.instruction ?? "",
        recipientName: letter.recipient[0],
        recipientLine1: letter.recipient[1],
        recipientLine2: letter.recipient[2],
        reference: letter.reference,
        subject: letter.subject,
        body: letter.body,
        summary: letter.summary,
        status: letter.status,
        createdAt: created,
        updatedAt: created,
      })
      .returning({ id: letters.id });
    letterIds.set(letter.key, row.id);
  }

  if (spec.email === jan.email) await seedDemoAgenda(tx, user.id);

  for (const order of spec.orders) {
    const letter = spec.letters.find((item) => item.key === order.letterKey);
    if (!letter) continue;
    const created = daysAgo(order.daysAgo);
    const snapshot: OrderSnapshot = {
      title: letter.title,
      sender: spec.sender,
      recipient: {
        name: letter.recipient[0],
        line1: letter.recipient[1],
        line2: letter.recipient[2],
      },
      reference: letter.reference,
      subject: letter.subject,
      body: letter.body,
      letterDate: created.toISOString(),
    };

    await tx.insert(orders).values({
      userId: user.id,
      letterId: letterIds.get(order.letterKey) ?? null,
      shippingMethod: order.method,
      carrier: carrierForCountry(spec.sender.country),
      amountCents: shippingAmountCents(order.method),
      currency: CURRENCY,
      status: order.status,
      paymentMethod: order.paymentMethod ?? null,
      snapshot,
      trackingCode: order.tracking ?? null,
      createdAt: created,
      updatedAt: created,
      paidAt:
        order.paidDaysAgo !== undefined ? daysAgo(order.paidDaysAgo) : null,
      sentAt:
        order.sentDaysAgo !== undefined ? daysAgo(order.sentDaysAgo) : null,
    });
  }
}

async function seedIfEmpty(): Promise<void> {
  const [demo] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, jan.email))
    .limit(1);
  if (demo) return;

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  await db.transaction(async (tx) => {
    for (const spec of DEMO_USERS) {
      await seedUser(tx, spec, passwordHash);
    }
  });
}

let seeding: Promise<void> | null = null;

const DEMO_CLIENT_PROFILES: Record<
  string,
  Array<{
    label: string;
    fullName: string;
    street: string;
    postalCode: string;
    city: string;
    country: Country;
    email: string;
    phone: string;
    birthDate: string;
    isDefault: boolean;
    references: Array<{ id: string; label: string; value: string }>;
  }>
> = {
  "demo@postai.app": [
    {
      label: "Privé · Grensarbeider Aachen",
      fullName: "Jan de Vries",
      street: "Lindenstraße 14",
      postalCode: "52064",
      city: "Aachen",
      country: "DE",
      email: "jan.devries@example.com",
      phone: "+49 241 555 0148",
      birthDate: "14.03.1984",
      isDefault: true,
      references: [
        { id: "cp-jan-steuer", label: "Steuer-ID", value: "12 345 678 901" },
        { id: "cp-jan-bsn", label: "BSN", value: "123456782" },
        {
          id: "cp-jan-iban",
          label: "IBAN",
          value: "DE89 3704 0044 0532 0130 00",
        },
        { id: "cp-jan-klant", label: "Klantnummer", value: "KN-483920" },
      ],
    },
    {
      label: "Zakelijk · De Vries Advies B.V.",
      fullName: "De Vries Advies B.V. (t.a.v. J. de Vries)",
      street: "Stationsplein 22",
      postalCode: "6221 BT",
      city: "Maastricht",
      country: "NL",
      email: "administratie@devries-advies.example.nl",
      phone: "+31 43 555 0190",
      birthDate: "",
      isDefault: false,
      references: [
        { id: "cp-bv-kvk", label: "KvK-nummer", value: "84729103" },
        { id: "cp-bv-btw", label: "BTW-id", value: "NL863210942B01" },
        { id: "cp-bv-iban", label: "IBAN", value: "NL91 ABNA 0417 1643 00" },
      ],
    },
    {
      label: "Cliëntdossier · Sophie Bakker",
      fullName: "Sophie Bakker",
      street: "Mozartstraße 9",
      postalCode: "40479",
      city: "Düsseldorf",
      country: "DE",
      email: "sophie.bakker@example.nl",
      phone: "+49 211 555 0164",
      birthDate: "28.09.1990",
      isDefault: false,
      references: [
        { id: "cp-sb-steuer", label: "Steuer-ID", value: "98 765 432 109" },
        { id: "cp-sb-stnr", label: "Steuernummer", value: "105/5214/0892" },
        { id: "cp-sb-bsn", label: "BSN", value: "294810573" },
      ],
    },
  ],
};

/** Seeds realistic client/sender profiles once for demo accounts (also on pre-seeded databases). */
export async function ensureDemoClientProfiles(
  userId: string,
  email: string,
): Promise<void> {
  if (isProduction()) return;
  const specs = DEMO_CLIENT_PROFILES[email.toLowerCase()];
  if (!specs || specs.length === 0) return;

  const [{ value }] = await db
    .select({ value: count() })
    .from(clientProfiles)
    .where(eq(clientProfiles.userId, userId));
  if (Number(value) > 0) return;

  await db.insert(clientProfiles).values(
    specs.map((spec) => ({
      userId,
      ...spec,
      createdAt: daysAgo(15),
      updatedAt: daysAgo(15),
    })),
  );
}

/** Idempotent, cached per process. Safe to call on every login or admin request. */
export function ensureDemoData(): Promise<void> {
  if (isProduction()) return Promise.resolve();
  seeding ??= seedIfEmpty().catch((error) => {
    seeding = null;
    throw error;
  });
  return seeding;
}
