/**
 * Taxon Filter Module
 * A taxon autocomplete whose picks become removable chips, used both for
 * "only show these taxa" (mode "include") and "leave these out" (mode "exclude").
 * Requires constants.js, shared-utils.js, autocomplete.js and taxon-filter.css.
 *
 * Usage on any page:
 *   <label for="excludeTaxonInput">Exclude taxa:</label>
 *   <div id="excludeTaxa"></div>
 *
 *   const excludeTaxa = initTaxonFilter(document.getElementById("excludeTaxa"), {
 *     mode: "exclude", // or "include"
 *     inputId: "excludeTaxonInput", // ties the input to the page's <label>
 *     // all optional:
 *     storageKey: "mypageExcludedTaxa", // remembers the picks
 *     placeholder: "Exclude taxa",
 *     popularTaxa: [{ id: 3, name: "Birds", rank: "Class" }], // offered on focus
 *     onChange: (taxa) => {},
 *   });
 *   fetch(`${API_BASE}/observations/species_counts?...${excludeTaxa.getParams()}`);
 *
 * In a flex row of search boxes, use <div id="excludeTaxa" class="taxon-filter-inline">:
 * the input sits in the row like the other boxes and the chips wrap onto their own line.
 */

const TAXON_FILTER_MODES = {
  include: { param: "taxon_id", removeLabel: "Stop filtering by" },
  exclude: { param: "without_taxon_id", removeLabel: "Stop excluding" },
};

/** Query fragment for the iNaturalist API; "" when nothing is picked. */
function buildTaxonFilterParams(mode, taxa) {
  if (taxa.length === 0) return "";
  return `&${TAXON_FILTER_MODES[mode].param}=${taxa.map((t) => t.id).join(",")}`;
}

/** e.g. "Birds, Plants" */
function taxonFilterNames(taxa) {
  return taxa.map((t) => t.name).join(", ");
}

/** Read a saved [{ id, name }] list, dropping anything malformed. */
function parseSavedTaxa(json) {
  try {
    const saved = JSON.parse(json);
    if (!Array.isArray(saved)) return [];
    return saved
      .filter((t) => t && Number.isInteger(t.id) && typeof t.name === "string")
      .map((t) => ({ id: t.id, name: t.name }));
  } catch (e) {
    return [];
  }
}

/**
 * Taxa in page URLs: ?taxon_id=3,47126&taxon=Birds|Plants. Names are split on
 * "|" because common names can contain commas; one taxon reads as it always did.
 */
function parseUrlTaxa(ids, names) {
  if (!ids || !names) return [];
  const nameList = names.split("|");
  return ids
    .split(",")
    .map((id, i) => ({ id: Number(id), name: nameList[i] || `Taxon ${id}` }))
    .filter((t) => Number.isInteger(t.id) && t.id > 0);
}

function updateUrlWithTaxa(taxa) {
  updateUrlWithTaxon(taxa.map((t) => t.id).join(","), taxa.map((t) => t.name).join("|"));
}

function initTaxonFilter(container, options) {
  const {
    mode,
    inputId = "",
    storageKey = null,
    placeholder = "Search a taxon...",
    popularTaxa = [],
    onChange = null,
  } = options;
  const { removeLabel } = TAXON_FILTER_MODES[mode];
  let taxa = storageKey ? parseSavedTaxa(localStorage.getItem(storageKey)) : [];

  container.classList.add("taxon-filter");
  container.innerHTML = `
    <div class="taxon-filter-search">
      <input type="text" class="taxon-input" autocomplete="off" />
      <div class="taxon-autocomplete"></div>
    </div>
    <div class="taxon-filter-chips"></div>
  `;
  const input = container.querySelector("input");
  const suggestions = container.querySelector(".taxon-autocomplete");
  const chips = container.querySelector(".taxon-filter-chips");
  if (inputId) input.id = inputId;

  function render() {
    // "All Species" and the like stop being true once something is picked
    input.placeholder = mode === "include" && taxa.length > 0 ? "Add another taxon" : placeholder;
    chips.innerHTML = taxa
      .map(
        (taxon) => `
        <span class="taxon-filter-chip ${mode}">
          ${escapeHtml(taxon.name)}
          <button type="button" data-id="${taxon.id}" aria-label="${removeLabel} ${escapeHtml(taxon.name)}">&times;</button>
        </span>
      `
      )
      .join("");
  }

  function setTaxa(next) {
    taxa = next;
    if (storageKey) {
      if (taxa.length > 0) {
        localStorage.setItem(storageKey, JSON.stringify(taxa));
      } else {
        localStorage.removeItem(storageKey);
      }
    }
    render();
    if (onChange) onChange(taxa.slice());
  }

  function addTaxon(taxon) {
    input.value = "";
    if (!taxa.some((t) => t.id === taxon.id)) {
      setTaxa([...taxa, { id: taxon.id, name: taxon.preferred_common_name || taxon.name }]);
    }
  }

  function suggestionHtml(name, detail) {
    return `
      <div class="autocomplete-item taxon-suggestion">
        <div class="taxon-name">${escapeHtml(name)}</div>
        <div class="taxon-rank">${escapeHtml(detail)}</div>
      </div>
    `;
  }

  const autocomplete = createAutocomplete({
    inputElement: input,
    containerElement: suggestions,
    fetchUrl: (query) => `${API_BASE}/taxa/autocomplete?q=${encodeURIComponent(query)}&per_page=10`,
    formatResult: (taxon) =>
      suggestionHtml(taxon.preferred_common_name || taxon.name, `${taxon.name} · ${taxon.rank}`),
    onSelect: addTaxon,
  });
  initAutocompleteClickOutside([{ input, container: suggestions }]);

  // Empty box: offer the popular groups that aren't picked yet
  function showPopularTaxa() {
    const offered = popularTaxa.filter((p) => !taxa.some((t) => t.id === p.id));
    if (input.value.trim() || offered.length === 0) return;
    suggestions.innerHTML = offered.map((t) => suggestionHtml(t.name, t.rank)).join("");
    suggestions.style.display = "block";
    suggestions.querySelectorAll(".autocomplete-item").forEach((item, i) => {
      item.addEventListener("click", () => {
        addTaxon(offered[i]);
        autocomplete.clear();
      });
    });
  }
  input.addEventListener("focus", showPopularTaxa);
  // The box can still have focus after a pick, and then focus won't fire again
  input.addEventListener("click", showPopularTaxa);
  input.addEventListener("input", showPopularTaxa);

  chips.addEventListener("click", (e) => {
    const button = e.target.closest("button");
    if (button) setTaxa(taxa.filter((t) => t.id !== Number(button.dataset.id)));
  });

  render();

  return {
    getTaxa: () => taxa.slice(),
    setTaxa,
    getNames: () => taxonFilterNames(taxa),
    getParams: () => buildTaxonFilterParams(mode, taxa),
  };
}

// Allow unit tests (Node) to import the helpers; no-op in the browser.
if (typeof module !== "undefined" && module.exports) {
  module.exports = { buildTaxonFilterParams, taxonFilterNames, parseSavedTaxa, parseUrlTaxa };
}
