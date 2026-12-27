const test = require("node:test");
const assert = require("node:assert/strict");

const fresh = require("../fresh-nearby.js");

const row = (id, count = 1, extra = {}) => ({
  count,
  taxon: { id, name: `Species ${id}`, ...extra },
});

test("the window falls back to 7 days and starts on a local date", () => {
  assert.equal(fresh.normalizeFreshDays("14"), 14);
  assert.equal(fresh.normalizeFreshDays("9999"), 7);
  assert.equal(fresh.normalizeFreshDays(null), 7);
  assert.equal(fresh.freshSince(7, new Date(2026, 0, 3, 23, 30)), "2025-12-27");
});

test("my list covers everywhere unless limited to the place", () => {
  const query = { userId: 5, placeId: 10, taxonId: "3" };
  assert.doesNotMatch(fresh.myListParams({ ...query, onlyThisPlace: false }), /place_id/);
  assert.match(fresh.myListParams({ ...query, onlyThisPlace: true }), /place_id=10/);
  assert.match(fresh.myListParams(query), /taxon_id=3/);
});

test("species already on my list are left out, subspecies included", () => {
  const place = [row(1), row(2), row(30, 1, { ancestor_ids: [9, 3, 30] })];
  assert.deepEqual(
    fresh.pickFreshSpecies(place, [row(1), row(3)]).map((r) => r.taxon.id),
    [2]
  );
});

test("sorting by rarest uses worldwide counts and keeps the input intact", () => {
  const rows = [row(1, 9, { observations_count: 500 }), row(2, 1, { observations_count: 4 })];
  assert.deepEqual(
    fresh.sortFreshSpecies(rows, "rarest").map((r) => r.taxon.id),
    [2, 1]
  );
  assert.equal(rows[0].taxon.id, 1);
});

test("species crowded out by a common one are asked for again", async () => {
  const asked = [];
  const full = Array.from({ length: fresh.SIGHTINGS_PER_PAGE }, (_, i) => ({
    id: i,
    taxon: { id: 1 },
  }));
  const found = await fresh.fetchLatestSightings(
    [1, 2],
    (ids) => ids.join(","),
    async (url) => {
      asked.push(url);
      return {
        results: url === "2" ? [{ id: 777, taxon: { id: 20, ancestor_ids: [2, 20] } }] : full,
      };
    }
  );
  assert.deepEqual(asked, ["1,2", "2"]);
  assert.equal(found.get(1).id, 0);
  assert.equal(found.get(2).id, 777);
});
