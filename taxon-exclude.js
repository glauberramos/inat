/**
 * Taxon Exclude Module
 * "Exclude taxa" field: a taxon autocomplete whose picks become removable chips.
 * Requires constants.js, shared-utils.js, autocomplete.js and taxon-exclude.css.
 *
 * Usage on any page:
 *   <label for="excludeTaxonInput">Exclude taxa:</label>
 *   <div id="excludeTaxa"></div>
 *
 *   const excludeTaxa = initTaxonExclude(document.getElementById("excludeTaxa"), {
 *     inputId: "excludeTaxonInput", // ties the input to the page's <label>
 *     storageKey: "mypageExcludedTaxa", // optional, remembers the picks
 *     placeholder: "Exclude taxa", // optional
 *     onChange: (taxa) => {}, // optional
 *   });
 *
 * In a flex row of search boxes, use <div id="excludeTaxa" class="taxon-exclude-inline">:
 * the input sits in the row like the other boxes and the chips wrap onto their own line.
 *   fetch(`${API_BASE}/observations/species_counts?...${excludeTaxa.getParams()}`);
 */

/** Query fragment for the iNaturalist API; "" when nothing is excluded. */
function buildExcludeTaxaParams(taxa) {
  return taxa.length > 0 ? `&without_taxon_id=${taxa.map((t) => t.id).join(",")}` : "";
}

/** e.g. "Excluding Birds, Plants"; "" when nothing is excluded. */
function describeExcludedTaxa(taxa) {
  return taxa.length > 0 ? `Excluding ${taxa.map((t) => t.name).join(", ")}` : "";
}

/** Read a saved [{ id, name }] list, dropping anything malformed. */
function parseExcludedTaxa(json) {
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

function initTaxonExclude(container, options = {}) {
  const {
    inputId = "",
    storageKey = null,
    placeholder = "Search a taxon to exclude...",
    onChange = null,
  } = options;
  let taxa = storageKey ? parseExcludedTaxa(localStorage.getItem(storageKey)) : [];

  container.classList.add("taxon-exclude");
  container.innerHTML = `
    <div class="taxon-exclude-search">
      <input type="text" class="taxon-input" placeholder="${escapeHtml(placeholder)}" autocomplete="off" />
      <div class="taxon-autocomplete"></div>
    </div>
    <div class="taxon-exclude-chips"></div>
  `;
  const input = container.querySelector("input");
  const suggestions = container.querySelector(".taxon-autocomplete");
  const chips = container.querySelector(".taxon-exclude-chips");
  if (inputId) input.id = inputId;

  function renderChips() {
    chips.innerHTML = taxa
      .map(
        (taxon) => `
        <span class="taxon-exclude-chip">
          ${escapeHtml(taxon.name)}
          <button type="button" data-id="${taxon.id}" aria-label="Stop excluding ${escapeHtml(taxon.name)}">&times;</button>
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
    renderChips();
    if (onChange) onChange(taxa.slice());
  }

  createAutocomplete({
    inputElement: input,
    containerElement: suggestions,
    fetchUrl: (query) => `${API_BASE}/taxa/autocomplete?q=${encodeURIComponent(query)}&per_page=10`,
    formatResult: (taxon) => `
      <div class="autocomplete-item taxon-suggestion">
        <div class="taxon-name">${escapeHtml(taxon.preferred_common_name || taxon.name)}</div>
        <div class="taxon-rank">${escapeHtml(taxon.name)} · ${escapeHtml(taxon.rank)}</div>
      </div>
    `,
    onSelect: (taxon) => {
      input.value = "";
      input.focus();
      if (!taxa.some((t) => t.id === taxon.id)) {
        setTaxa([...taxa, { id: taxon.id, name: taxon.preferred_common_name || taxon.name }]);
      }
    },
  });
  initAutocompleteClickOutside([{ input, container: suggestions }]);

  chips.addEventListener("click", (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    setTaxa(taxa.filter((t) => t.id !== Number(button.dataset.id)));
    input.focus();
  });

  renderChips();

  return {
    getTaxa: () => taxa.slice(),
    getParams: () => buildExcludeTaxaParams(taxa),
    describe: () => describeExcludedTaxa(taxa),
    clear: () => setTaxa([]),
  };
}

// Allow unit tests (Node) to import the helpers; no-op in the browser.
if (typeof module !== "undefined" && module.exports) {
  module.exports = { buildExcludeTaxaParams, describeExcludedTaxa, parseExcludedTaxa };
}
