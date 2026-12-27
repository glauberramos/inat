// Pure logic for the Fresh Nearby tool: species reported in a place over the
// last few days that a user has not recorded yet. DOM wiring lives in
// fresh-nearby.html; keeping this here lets Node run the tests.

const FRESH_DAYS = [7, 14, 30];
// /observations accepts many taxon ids at once, but its answer is capped at 200
const SIGHTINGS_PER_PAGE = 200;
const SIGHTINGS_MAX_ROUNDS = 4;

function normalizeFreshDays(value) {
  const days = Number(value);
  return FRESH_DAYS.includes(days) ? days : FRESH_DAYS[0];
}

// First day of the window, as a local date: 7 days back from Dec 27 is Dec 20.
function freshSince(days, today = new Date()) {
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - days);
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Query params shared by the species list and the sightings behind it.
function freshPlaceParams({ placeId, taxonId, since }) {
  return (
    `verifiable=true&hrank=species&place_id=${placeId}&d1=${since}` +
    (taxonId ? `&taxon_id=${taxonId}` : "")
  );
}

// The user's own species: everywhere, or only those recorded in the place.
function myListParams({ userId, placeId, taxonId, onlyThisPlace }) {
  return (
    `verifiable=true&hrank=species&user_id=${userId}` +
    (onlyThisPlace ? `&place_id=${placeId}` : "") +
    (taxonId ? `&taxon_id=${taxonId}` : "")
  );
}

// Rows of a place's species_counts the user has not recorded. A subspecies of
// a species on the user's list counts as already seen.
function pickFreshSpecies(placeRows, myRows) {
  const mine = new Set((myRows || []).filter((row) => row.taxon).map((row) => row.taxon.id));
  return (placeRows || []).filter(
    (row) =>
      row.taxon &&
      !mine.has(row.taxon.id) &&
      !(row.taxon.ancestor_ids || []).some((id) => mine.has(id))
  );
}

const FRESH_SORTS = {
  reported: (a, b) => b.count - a.count,
  rarest: (a, b) => (a.taxon.observations_count || 0) - (b.taxon.observations_count || 0),
  name: (a, b) => freshName(a.taxon).localeCompare(freshName(b.taxon)),
};

function freshName(taxon) {
  return taxon.preferred_common_name || taxon.name;
}

function sortFreshSpecies(rows, sort) {
  return [...rows].sort(FRESH_SORTS[sort] || FRESH_SORTS.reported);
}

// Newest sighting per wanted taxon id. Observations arrive newest first and
// may be of a subspecies, so match on ancestors too.
function latestSightings(taxonIds, observations) {
  const wanted = new Set(taxonIds);
  const latest = new Map();
  for (const obs of observations || []) {
    if (!obs.taxon) continue;
    const id = [obs.taxon.id, ...(obs.taxon.ancestor_ids || [])].find((t) => wanted.has(t));
    if (id !== undefined && !latest.has(id)) latest.set(id, obs);
  }
  return latest;
}

// Find the newest sighting of each species. One very common species can fill
// the whole answer, so ask again for the ones that got crowded out.
async function fetchLatestSightings(taxonIds, buildUrl, getJSON) {
  const found = new Map();
  let missing = [...taxonIds];
  for (let round = 0; missing.length && round < SIGHTINGS_MAX_ROUNDS; round++) {
    const data = await getJSON(buildUrl(missing));
    const latest = latestSightings(missing, data.results);
    latest.forEach((obs, id) => found.set(id, obs));
    missing = missing.filter((id) => !latest.has(id));
    if (!latest.size || (data.results || []).length < SIGHTINGS_PER_PAGE) break;
  }
  return found;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    normalizeFreshDays,
    freshSince,
    freshPlaceParams,
    myListParams,
    pickFreshSpecies,
    sortFreshSpecies,
    latestSightings,
    fetchLatestSightings,
    SIGHTINGS_PER_PAGE,
  };
}
