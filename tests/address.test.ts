import { test } from "node:test";
import assert from "node:assert/strict";
import { detectAddressCountry, formatAddressBlock, parseAddressBlock, splitPostalCity } from "../src/lib/address";

test("parses the official Dutch multi-line address format", () => {
  assert.deepEqual(parseAddressBlock("Julian de Jager\nAchterweg 15\n26831 Bunde"), {
    name: "Julian de Jager",
    line1: "Achterweg 15",
    line2: "26831 Bunde",
  });
  assert.deepEqual(parseAddressBlock("Sanne de Vries\nKeizersgracht 100 B\n1234 AB Amsterdam"), {
    name: "Sanne de Vries",
    line1: "Keizersgracht 100 B",
    line2: "1234 AB Amsterdam",
  });
});

test("parses the official German multi-line address format", () => {
  assert.deepEqual(parseAddressBlock("Julian de Jager\nBahnhofstraße 1\n52064 Aachen"), {
    name: "Julian de Jager",
    line1: "Bahnhofstraße 1",
    line2: "52064 Aachen",
  });
});

test("parses comma-separated one-liners in both countries", () => {
  assert.deepEqual(parseAddressBlock("Achterweg 15, 26831 Bunde"), {
    name: "",
    line1: "Achterweg 15",
    line2: "26831 Bunde",
  });
  assert.deepEqual(parseAddressBlock("Julian de Jager, Achterweg 15, 26831 Bunde"), {
    name: "Julian de Jager",
    line1: "Achterweg 15",
    line2: "26831 Bunde",
  });
  assert.deepEqual(parseAddressBlock("Musterstraße 1, 12345 Berlin"), {
    name: "",
    line1: "Musterstraße 1",
    line2: "12345 Berlin",
  });
});

test("parses a single unseparated line with an embedded postal code", () => {
  assert.deepEqual(parseAddressBlock("Achterweg 15 26831 Bunde"), {
    name: "",
    line1: "Achterweg 15",
    line2: "26831 Bunde",
  });
  assert.deepEqual(parseAddressBlock("Bahnhofstraße 1 52064 Aachen"), {
    name: "",
    line1: "Bahnhofstraße 1",
    line2: "52064 Aachen",
  });
});

test("handles an organization without a street line", () => {
  assert.deepEqual(parseAddressBlock("Finanzamt Aachen\n52070 Aachen"), {
    name: "Finanzamt Aachen",
    line1: "",
    line2: "52070 Aachen",
  });
});

test("keeps names that contain digits out of the street line", () => {
  assert.deepEqual(parseAddressBlock("3M GmbH\nHauptstraße 2\n12345 Berlin"), {
    name: "3M GmbH",
    line1: "Hauptstraße 2",
    line2: "12345 Berlin",
  });
});

test("degrades safely on partial input instead of throwing", () => {
  assert.deepEqual(parseAddressBlock(""), { name: "", line1: "", line2: "" });
  assert.deepEqual(parseAddressBlock("\n \n"), { name: "", line1: "", line2: "" });
  assert.deepEqual(parseAddressBlock("Achterweg 15"), { name: "", line1: "Achterweg 15", line2: "" });
  assert.deepEqual(parseAddressBlock("Gewoon een naam"), { name: "Gewoon een naam", line1: "", line2: "" });
  assert.deepEqual(parseAddressBlock("Naam\nAchterweg 15"), {
    name: "Naam",
    line1: "Achterweg 15",
    line2: "",
  });
});

test("round-trips through formatAddressBlock", () => {
  const value = parseAddressBlock("Julian de Jager\nAchterweg 15\n26831 Bunde");
  assert.equal(formatAddressBlock(value), "Julian de Jager\nAchterweg 15\n26831 Bunde");
  assert.equal(formatAddressBlock(parseAddressBlock("")), "");
});

test("splitPostalCity handles Dutch and German postal lines", () => {
  assert.deepEqual(splitPostalCity("52064 Aachen"), { postalCode: "52064", city: "Aachen" });
  assert.deepEqual(splitPostalCity("1234 AB Maastricht"), { postalCode: "1234 AB", city: "Maastricht" });
  assert.deepEqual(splitPostalCity("1234AB Maastricht"), { postalCode: "1234 AB", city: "Maastricht" });
  assert.deepEqual(splitPostalCity(""), { postalCode: "", city: "" });
  assert.equal(detectAddressCountry("1234 AB Maastricht"), "NL");
  assert.equal(detectAddressCountry("52064 Aachen"), "DE");
  assert.equal(detectAddressCountry("Aachen"), null);
});
