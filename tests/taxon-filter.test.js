const test = require("node:test");
const assert = require("node:assert/strict");

const {
  buildTaxonFilterParams,
  taxonFilterNames,
  parseSavedTaxa,
  parseUrlTaxa,
} = require("../taxon-filter.js");

const birds = { id: 3, name: "Birds" };
const plants = { id: 47126, name: "Plants" };

test("buildTaxonFilterParams joins ids into the parameter for each mode", () => {
  assert.equal(buildTaxonFilterParams("include", []), "");
  assert.equal(buildTaxonFilterParams("exclude", []), "");
  assert.equal(buildTaxonFilterParams("include", [birds, plants]), "&taxon_id=3,47126");
  assert.equal(buildTaxonFilterParams("exclude", [birds, plants]), "&without_taxon_id=3,47126");
});

test("taxonFilterNames lists the picked names", () => {
  assert.equal(taxonFilterNames([]), "");
  assert.equal(taxonFilterNames([birds, plants]), "Birds, Plants");
});

test("parseSavedTaxa round-trips a saved list and survives bad data", () => {
  assert.deepEqual(parseSavedTaxa(JSON.stringify([birds, plants])), [birds, plants]);
  assert.deepEqual(parseSavedTaxa(null), []);
  assert.deepEqual(parseSavedTaxa("not json"), []);
  assert.deepEqual(parseSavedTaxa('{"id":3}'), []);
  assert.deepEqual(parseSavedTaxa('[null,{"id":"3&x=1","name":"X"},{"id":3}]'), []);
});

test("parseUrlTaxa reads old single-taxon links and new lists", () => {
  assert.deepEqual(parseUrlTaxa("3", "Aves"), [{ id: 3, name: "Aves" }]);
  assert.deepEqual(parseUrlTaxa("3,47126", "Birds|Plants"), [birds, plants]);
  assert.deepEqual(parseUrlTaxa("848317", "Ungulates, Carnivorans, and Allies"), [
    { id: 848317, name: "Ungulates, Carnivorans, and Allies" },
  ]);
  assert.deepEqual(parseUrlTaxa("3,47126", "Birds"), [birds, { id: 47126, name: "Taxon 47126" }]);
  assert.deepEqual(parseUrlTaxa("3&x=1,,abc", "a|b|c"), []);
  assert.deepEqual(parseUrlTaxa(null, null), []);
});
