const test = require("node:test");
const assert = require("node:assert/strict");

const {
  buildExcludeTaxaParams,
  describeExcludedTaxa,
  parseExcludedTaxa,
} = require("../taxon-exclude.js");

const birds = { id: 3, name: "Birds" };
const plants = { id: 47126, name: "Plants" };

test("buildExcludeTaxaParams joins ids into without_taxon_id", () => {
  assert.equal(buildExcludeTaxaParams([]), "");
  assert.equal(buildExcludeTaxaParams([birds]), "&without_taxon_id=3");
  assert.equal(buildExcludeTaxaParams([birds, plants]), "&without_taxon_id=3,47126");
});

test("describeExcludedTaxa names the excluded taxa", () => {
  assert.equal(describeExcludedTaxa([]), "");
  assert.equal(describeExcludedTaxa([birds, plants]), "Excluding Birds, Plants");
});

test("parseExcludedTaxa round-trips a saved list and survives bad data", () => {
  assert.deepEqual(parseExcludedTaxa(JSON.stringify([birds, plants])), [birds, plants]);
  assert.deepEqual(parseExcludedTaxa(null), []);
  assert.deepEqual(parseExcludedTaxa("not json"), []);
  assert.deepEqual(parseExcludedTaxa('{"id":3}'), []);
  assert.deepEqual(parseExcludedTaxa('[null,{"id":"3&x=1","name":"X"},{"id":3}]'), []);
});
