import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fulfillmentIssue, unfilledPlaceholders } from "../src/lib/letters/preflight";

describe("letter delivery preflight", () => {
  it("detects unresolved template tokens across document fields without duplicates", () => {
    assert.deepEqual(
      unfilledPlaceholders(["Antrag bis [gewünschtes Datum]", "Datum [Datum]", "Nochmals [Datum]", null]),
      ["[gewünschtes Datum]", "[Datum]"],
    );
    assert.deepEqual(unfilledPlaceholders(["brief klaar", "Geen open velden"]), []);
  });

  it("blocks postal fulfilment when the subject/body still contains placeholders", () => {
    assert.equal(fulfillmentIssue({
      recipientName: "Finanzamt",
      recipientLine1: "Musterstraße 1",
      recipientLine2: "12345 Berlin",
      subject: "Antrag bis [gewünschtes Datum]",
      body: "Bitte prüfen Sie meinen Antrag.",
    }), "unfinished_template");
  });

  it("blocks unresolved recipient address fields and leaves completed letters alone", () => {
    assert.equal(fulfillmentIssue({
      recipientName: "Finanzamt",
      recipientLine1: "Musterstraße 1",
      recipientLine2: "[PLZ Ort]",
      subject: "Antrag auf Fristverlängerung",
      body: "Bitte verlängern Sie die Frist.",
    }), "recipient_missing");
    assert.equal(fulfillmentIssue({
      recipientName: "Finanzamt",
      recipientLine1: "Musterstraße 1",
      recipientLine2: "12345 Berlin",
      subject: "Antrag auf Fristverlängerung",
      body: "Bitte verlängern Sie die Frist.",
    }), null);
  });
});
