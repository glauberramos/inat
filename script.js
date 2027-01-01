document.addEventListener("DOMContentLoaded", function () {
  const placeNameInput = document.getElementById("placeNameInput");
  const placeIdInput = document.getElementById("placeIdInput");
  const usernameInput = document.getElementById("usernameInput");
  const taxonInput = document.getElementById("taxonInput");
  const taxonAutocomplete = document.getElementById("taxonAutocomplete");
  const taxonIdHidden = document.getElementById("taxonIdHidden");
  const searchButton = document.getElementById("searchButton");
  const speciesGrid = document.getElementById("speciesGrid");
  const loading = document.getElementById("loading");
  const observedCount = document.getElementById("observedCount");
  const totalCount = document.getElementById("totalCount");
  const percentObserved = document.getElementById("percentObserved");
  const missingCount = document.getElementById("missingCount");
  const progressBar = document.getElementById("progressBar");
  const filterToggleButtons = document.querySelectorAll(".filter-toggle-btn");
  let speciesFilter = "all";
  const advancedOptionsButton = document.getElementById("advancedOptionsButton");
  const advancedOptionsSection = document.getElementById("advancedOptionsSection");
  const wildCheckbox = document.getElementById("wildCheckbox");
  const researchGradeCheckbox = document.getElementById("researchGradeCheckbox");
  const threatenedCheckbox = document.getElementById("threatenedCheckbox");
  const endemicCheckbox = document.getElementById("endemicCheckbox");
  const verifiableCheckbox = document.getElementById("verifiableCheckbox");
  const languageSelect = document.getElementById("languageSelect");
  const downloadButton = document.getElementById("downloadButton");
  const locationName = document.getElementById("locationName");
  const mapBoundsInput = document.getElementById("mapBoundsInput");
  const dateRangePresets = document.getElementById("dateRangePresets");
  const dateRangeCustom = document.getElementById("dateRangeCustom");
  const dateFromInput = document.getElementById("dateFromInput");
  const dateToInput = document.getElementById("dateToInput");
  const myListPeriodSelect = document.getElementById("myListPeriodSelect");
  const myListPlaceSelect = document.getElementById("myListPlaceSelect");
  const observedPeriod = document.getElementById("observedPeriod");
  const excludeTaxa = initTaxonExclude(document.getElementById("excludeTaxa"), {
    inputId: "excludeTaxonInput",
    storageKey: "speciesdexExcludedTaxa",
  });
  let dateRangePreset = "all";

  // Load saved username, place ID, taxon, and limit preference from localStorage
  const savedUsername = localStorage.getItem("inatUsername");
  const savedPlaceId = localStorage.getItem("inatPlaceId");
  const savedPlaceName = localStorage.getItem("inatPlaceName");
  const savedTaxon = localStorage.getItem("inatTaxonId");
  const savedLimit = localStorage.getItem("inatLimit");
  const savedProject = localStorage.getItem("inatProject");

  // URL parameter handling
  const urlParams = new URLSearchParams(window.location.search);
  const urlUsername = urlParams.get("user");
  const urlPlaceId = urlParams.get("place_id");
  const urlPlaceName = urlParams.get("place");

  const savedMapArea = localStorage.getItem("inatMapArea");

  // Handle place: URL param takes priority, then localStorage
  if (urlPlaceId && urlPlaceName) {
    placeIdInput.value = urlPlaceId;
    placeNameInput.value = urlPlaceName;
    localStorage.setItem("inatPlaceId", urlPlaceId);
    localStorage.setItem("inatPlaceName", urlPlaceName);
  } else if (savedMapArea) {
    mapBoundsInput.value = savedMapArea;
    placeNameInput.value = localStorage.getItem("inatPlaceName") || "Map area";
  } else if (savedProject) {
    placeNameInput.value = savedProject;
  } else if (savedPlaceId && savedPlaceName) {
    placeIdInput.value = savedPlaceId;
    placeNameInput.value = savedPlaceName;
  }

  if (savedTaxon && savedTaxon !== "all") {
    taxonIdHidden.value = savedTaxon;
    const savedTaxonName = localStorage.getItem("inatTaxonName");
    if (savedTaxonName) {
      taxonInput.value = savedTaxonName;
    }
  }

  if (savedLimit) {
    const limitSelect = document.getElementById("limitSelect");
    if (limitSelect) {
      limitSelect.value = savedLimit;
    }
  }

  // Handle username: URL param takes priority, then localStorage
  if (urlUsername) {
    usernameInput.value = urlUsername;
    localStorage.setItem("inatUsername", urlUsername);
  } else if (savedUsername) {
    usernameInput.value = savedUsername;
  }

  updateLocationName();

  // Save username when it changes
  usernameInput.addEventListener("change", () => {
    const username = usernameInput.value.trim();
    if (username) {
      localStorage.setItem("inatUsername", username);
    } else {
      localStorage.removeItem("inatUsername");
    }
  });

  // Save place name when it changes
  placeNameInput.addEventListener("change", () => {
    const placeName = placeNameInput.value.trim();

    if (placeName == "") {
      localStorage.removeItem("inatPlaceName");
      localStorage.removeItem("inatPlaceId");
      localStorage.removeItem("inatProject");
      localStorage.removeItem("inatProjectId");
      localStorage.removeItem("inatMapArea");
      placeIdInput.value = "";
      placeNameInput.value = "";
      if (mapBoundsInput) mapBoundsInput.value = "";
      updateUrlWithPlace(null, null);
      updateLocationName();
    }
  });

  // Predefined popular taxons
  const predefinedTaxons = [
    { id: "", name: "All Species", rank: "" },
    { id: "1", name: "Animals", rank: "Kingdom" },
    { id: "355675", name: "Vertebrates", rank: "Subphylum" },
    { id: "3", name: "Birds", rank: "Class" },
    { id: "40151", name: "Mammals", rank: "Class" },
    { id: "26036", name: "Reptiles", rank: "Class" },
    { id: "20978", name: "Amphibians", rank: "Class" },
    { id: "47178", name: "Fish", rank: "Superclass" },
    { id: "47158", name: "Insects", rank: "Class" },
    { id: "47157", name: "Butterflies and Moths", rank: "Order" },
    { id: "47208", name: "Beetles", rank: "Order" },
    { id: "47119", name: "Arachnids", rank: "Class" },
    { id: "47115", name: "Mollusks", rank: "Phylum" },
    { id: "47126", name: "Plants", rank: "Kingdom" },
    { id: "47170", name: "Fungi", rank: "Kingdom" },
  ];

  let taxonSearchTimeout;

  function showPredefinedTaxons() {
    taxonAutocomplete.innerHTML = predefinedTaxons
      .map(
        (taxon) => `
        <div class="taxon-suggestion" data-id="${taxon.id}" data-name="${taxon.name}">
          <div class="taxon-name">${taxon.name}</div>
          <div class="taxon-rank">${taxon.rank || "All taxa"}</div>
        </div>
      `
      )
      .join("");
    taxonAutocomplete.classList.add("active");
    attachTaxonClickHandlers();
  }

  function attachTaxonClickHandlers() {
    taxonAutocomplete.querySelectorAll(".taxon-suggestion").forEach((item) => {
      item.addEventListener("click", () => {
        const id = item.dataset.id;
        const name = item.dataset.name;
        taxonInput.value = id ? name : "";
        taxonIdHidden.value = id;
        if (id) {
          localStorage.setItem("inatTaxonId", id);
          localStorage.setItem("inatTaxonName", name);
        } else {
          localStorage.removeItem("inatTaxonId");
          localStorage.removeItem("inatTaxonName");
        }
        taxonAutocomplete.classList.remove("active");
      });
    });
  }

  taxonInput.addEventListener("focus", () => {
    if (!taxonInput.value.trim()) {
      showPredefinedTaxons();
    }
  });

  taxonInput.addEventListener("input", (e) => {
    clearTimeout(taxonSearchTimeout);
    const query = e.target.value.trim();

    // Clear taxon ID when input changes
    taxonIdHidden.value = "";

    if (!query) {
      showPredefinedTaxons();
      return;
    }

    if (query.length < 2) {
      taxonAutocomplete.classList.remove("active");
      return;
    }

    taxonSearchTimeout = setTimeout(async () => {
      try {
        const response = await fetch(
          `${API_BASE}/taxa/autocomplete?q=${encodeURIComponent(query)}&per_page=10`
        );
        const data = await response.json();

        if (data.results && data.results.length > 0) {
          taxonAutocomplete.innerHTML = data.results
            .map(
              (taxon) => `
              <div class="taxon-suggestion" data-id="${taxon.id}" data-name="${escapeHtml(taxon.preferred_common_name || taxon.name)}">
                <div class="taxon-name">${escapeHtml(taxon.preferred_common_name || taxon.name)}</div>
                <div class="taxon-rank">${escapeHtml(taxon.name)} · ${escapeHtml(taxon.rank)}</div>
              </div>
            `
            )
            .join("");
          taxonAutocomplete.classList.add("active");
          attachTaxonClickHandlers();
        } else {
          taxonAutocomplete.classList.remove("active");
        }
      } catch (error) {
        console.error("Error searching taxons:", error);
      }
    }, 300);
  });

  // Hide taxon autocomplete when clicking outside
  document.addEventListener("click", (e) => {
    if (!taxonInput.contains(e.target) && !taxonAutocomplete.contains(e.target)) {
      taxonAutocomplete.classList.remove("active");
    }
  });

  // Add event listener for limit selection
  const limitSelect = document.getElementById("limitSelect");
  if (limitSelect) {
    limitSelect.addEventListener("change", function () {
      // Save the selected limit to localStorage
      localStorage.setItem("inatLimit", this.value);
    });
  }

  // Date range filter: presets (last 30 days / 3 months / 12 months) plus a
  // custom from/to range. Only the custom range shows the date inputs.
  function setDateRangePreset(preset) {
    dateRangePreset = isDateRangePreset(preset) ? preset : "all";

    if (dateRangePresets) {
      dateRangePresets.querySelectorAll(".date-preset-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.range === dateRangePreset);
      });
    }

    if (dateRangeCustom) {
      dateRangeCustom.style.display = dateRangePreset === "custom" ? "flex" : "none";
    }
  }

  function getSelectedDateRange() {
    return resolveDateRange(
      dateRangePreset,
      dateFromInput ? dateFromInput.value : "",
      dateToInput ? dateToInput.value : ""
    );
  }

  if (dateFromInput) {
    dateFromInput.value = localStorage.getItem("inatDateFrom") || "";
  }
  if (dateToInput) {
    dateToInput.value = localStorage.getItem("inatDateTo") || "";
  }
  setDateRangePreset(localStorage.getItem("inatDateRange") || "all");

  if (dateRangePresets) {
    dateRangePresets.querySelectorAll(".date-preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setDateRangePreset(btn.dataset.range);
        localStorage.setItem("inatDateRange", dateRangePreset);
      });
    });
  }

  // "Compare with my:" — which of the user's own lists (life / year / month /
  // day, here or anywhere) the area's species are checked against, like
  // eBird Targets. Independent of the area's month + date filters.
  if (myListPeriodSelect) {
    Array.from(myListPeriodSelect.options).forEach((option) => {
      option.textContent = myListPeriodLabel(option.value);
    });
    let savedPeriod = localStorage.getItem("inatMyListPeriod");
    // Carry over the earlier "Apply date & month filters to my observations"
    // checkbox, which behaved exactly like "match"
    if (!savedPeriod && localStorage.getItem("inatApplyPeriodToMe") === "true") {
      savedPeriod = "match";
      localStorage.setItem("inatMyListPeriod", savedPeriod);
    }
    localStorage.removeItem("inatApplyPeriodToMe");
    if (isMyListPeriod(savedPeriod)) myListPeriodSelect.value = savedPeriod;
    myListPeriodSelect.addEventListener("change", () => {
      localStorage.setItem("inatMyListPeriod", myListPeriodSelect.value);
    });
  }

  if (myListPlaceSelect) {
    const savedPlace = localStorage.getItem("inatMyListPlace");
    if (savedPlace === "anywhere" || savedPlace === "area") myListPlaceSelect.value = savedPlace;
    myListPlaceSelect.addEventListener("change", () => {
      localStorage.setItem("inatMyListPlace", myListPlaceSelect.value);
    });
  }

  function getSelectedMonths() {
    return Array.from(document.querySelectorAll(".month-checkbox:checked")).map((cb) => cb.value);
  }

  // Human label for the active date + month filters, e.g. "this year · Jan, Feb".
  // Empty when neither filter is set.
  function describeSelectedPeriod() {
    const monthNames = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const presetLabels = {
      "30d": "the last 30 days",
      "3m": "the last 3 months",
      "12m": "the last 12 months",
      ytd: `this year (${new Date().getFullYear()})`,
      lastYear: `last year (${new Date().getFullYear() - 1})`,
    };
    const parts = [];
    const range = getSelectedDateRange();
    if (presetLabels[dateRangePreset]) {
      parts.push(presetLabels[dateRangePreset]);
    } else if (range.d1 || range.d2) {
      parts.push(`${range.d1 || "…"} to ${range.d2 || "today"}`);
    }
    const months = getSelectedMonths();
    if (months.length > 0) {
      parts.push(months.map((m) => monthNames[Number(m) - 1]).join(", "));
    }
    return parts.join(" · ");
  }

  function getMyListPeriod() {
    return myListPeriodSelect ? myListPeriodSelect.value : "life";
  }

  // Query fragment limiting the user's observations to the chosen list
  function buildMyListParams() {
    const period = getMyListPeriod();
    if (period !== "match") return buildMyListPeriodParams(period);
    const months = getSelectedMonths();
    return (
      (months.length > 0 ? `&month=${months.join(",")}` : "") +
      buildDateRangeParams(getSelectedDateRange())
    );
  }

  // Status-bar note naming the list being compared against, so a smaller
  // count isn't mistaken for a lifetime total. Empty for the life list.
  function describeMyList() {
    const period = getMyListPeriod();
    let list = "";
    if (period === "match") {
      const filters = describeSelectedPeriod();
      list = filters ? `observations from ${filters}` : "";
    } else if (period !== "life") {
      const label = myListPeriodLabel(period);
      list = label.charAt(0).toLowerCase() + label.slice(1);
    }
    return list ? `Compared with your ${list}` : "";
  }

  [
    { input: dateFromInput, key: "inatDateFrom" },
    { input: dateToInput, key: "inatDateTo" },
  ].forEach(({ input, key }) => {
    if (!input) return;
    input.addEventListener("change", () => {
      if (input.value) {
        localStorage.setItem(key, input.value);
      } else {
        localStorage.removeItem(key);
      }
    });
  });

  // Filter toggle: All / Missing / Observed
  function setSpeciesFilter(filter) {
    speciesFilter = filter;
    filterToggleButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.filter === filter);
    });
  }

  filterToggleButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setSpeciesFilter(btn.dataset.filter);
      filterSpecies();
    });
  });

  if (advancedOptionsButton && advancedOptionsSection) {
    advancedOptionsButton.addEventListener("click", function () {
      if (advancedOptionsSection.style.display === "none") {
        advancedOptionsSection.style.display = "block";
      } else {
        advancedOptionsSection.style.display = "none";
      }
    });
  }

  // Allow Enter key to trigger search on username input
  usernameInput.addEventListener("keypress", function (e) {
    if (e.key === "Enter") {
      searchEspecies();
    }
  });

  async function searchEspecies() {
    let placeId = placeIdInput.value.trim();
    const username = usernameInput.value.trim();
    let taxonId = taxonIdHidden.value || "all";

    // Check for map bounds selection
    let mapBounds = null;
    if (mapBoundsInput && mapBoundsInput.value) {
      try {
        mapBounds = JSON.parse(mapBoundsInput.value);
      } catch (e) {
        console.error("Error parsing map bounds:", e);
      }
    }

    setSpeciesFilter("all");

    if (!username) {
      alert("Please enter username");
      return;
    }

    // ISO dates compare correctly as strings
    const dateRange = getSelectedDateRange();
    if (dateRange.d1 && dateRange.d2 && dateRange.d1 > dateRange.d2) {
      alert("The start date must be on or before the end date");
      return;
    }

    if (!placeId && !mapBounds) {
      placeId = "any";
    }

    try {
      loading.style.display = "block";
      speciesGrid.innerHTML = "";
      updateStatus(0, 0); // Reset status
      if (observedPeriod) {
        observedPeriod.textContent = [describeMyList(), excludeTaxa.describe()]
          .filter(Boolean)
          .join(" · ");
      }

      // First, get the user's observations
      const userObservations = await getUserObservations(username, placeId, taxonId, mapBounds);

      // Then get the top species for the place
      const topSpecies = await getTopSpecies(placeId, taxonId, mapBounds);

      // Display the species
      displaySpecies(topSpecies, userObservations);
      updateLocationName();
    } catch (error) {
      console.error("Error:", error);
      alert("An error occurred while fetching the data");
    } finally {
      loading.style.display = "none";
    }
  }

  searchButton.addEventListener("click", async () => {
    searchEspecies();
  });

  // Add event listener for the advanced search button
  const searchButtonAdvanced = document.getElementById("searchButtonAdvanced");
  if (searchButtonAdvanced) {
    searchButtonAdvanced.addEventListener("click", async () => {
      searchEspecies();
    });
  }

  async function getUserObservations(username, placeId, taxonId, mapBounds) {
    const taxonParam = taxonId === "all" ? "" : `&taxon_id=${taxonId}`;
    const captiveParam = wildCheckbox && wildCheckbox.checked ? "&captive=false" : "";
    const researchGrade =
      researchGradeCheckbox && researchGradeCheckbox.checked ? "&quality_grade=research" : "";
    const threatened = threatenedCheckbox && threatenedCheckbox.checked ? "&threatened=true" : "";
    const endemic = endemicCheckbox && endemicCheckbox.checked ? "&endemic=true" : "";
    const verifiable = verifiableCheckbox && verifiableCheckbox.checked ? "&verifiable=true" : "";

    // The area's month + date filters only narrow the place's top species.
    // Which of the user's own lists counts (life, year, month, day…) comes
    // from the separate "Compare with my:" selects.
    const periodParam = buildMyListParams();

    // Check if we have a project selected instead of a place
    const projectId = localStorage.getItem("inatProjectId");
    let allPlacesParam = "";

    if (!myListPlaceSelect || myListPlaceSelect.value === "anywhere") {
      // Include all places - don't filter by location
      allPlacesParam = "";
    } else if (mapBounds) {
      // Map bounds selection takes priority
      if (mapBounds.type === "circle") {
        allPlacesParam = `&lat=${mapBounds.lat}&lng=${mapBounds.lng}&radius=${(mapBounds.radius / 1000).toFixed(2)}`;
      } else if (mapBounds.type === "rectangle") {
        allPlacesParam = `&swlat=${mapBounds.swlat}&swlng=${mapBounds.swlng}&nelat=${mapBounds.nelat}&nelng=${mapBounds.nelng}`;
      }
    } else if (projectId) {
      // If project is selected, use project filtering
      allPlacesParam = `&project_id=${projectId}`;
    } else if (placeId && placeId !== "any") {
      // If place is selected, use place filtering
      allPlacesParam = `&place_id=${placeId}`;
    }

    const url = `${API_BASE}/observations/taxonomy?user_login=${username}${allPlacesParam}${taxonParam}${captiveParam}${researchGrade}${threatened}${endemic}${verifiable}${periodParam}`;
    const response = await fetch(url);
    const data = await response.json();

    let allObservationIds = new Set(data.results.map((obs) => obs.id));

    return allObservationIds;
  }

  async function getTopSpecies(placeId, taxonId, mapBounds) {
    const taxonParam = taxonId === "all" ? "" : `&taxon_id=${taxonId}`;
    const captiveParam = wildCheckbox && wildCheckbox.checked ? "&captive=false" : "";
    const researchGrade =
      researchGradeCheckbox && researchGradeCheckbox.checked ? "&quality_grade=research" : "";
    const threatened = threatenedCheckbox && threatenedCheckbox.checked ? "&threatened=true" : "";
    const endemic = endemicCheckbox && endemicCheckbox.checked ? "&endemic=true" : "";
    const verifiable = verifiableCheckbox && verifiableCheckbox.checked ? "&verifiable=true" : "";
    // Only needed here: the user's own list is just matched against these species
    const excludeParam = excludeTaxa.getParams();
    const limit = document.getElementById("limitSelect").value;
    const selectedLanguage = languageSelect ? languageSelect.value : "en";
    const languageParam = commonNameParams(selectedLanguage);

    // Get selected months
    const selectedMonths = getSelectedMonths();
    const monthParam = selectedMonths.length > 0 ? `&month=${selectedMonths.join(",")}` : "";

    // Selected date range (preset or custom)
    const dateParam = buildDateRangeParams(getSelectedDateRange());

    // Check if we have a project selected instead of a place
    const projectId = localStorage.getItem("inatProjectId");
    let locationParam = "";

    if (mapBounds) {
      // Map bounds selection takes priority
      if (mapBounds.type === "circle") {
        locationParam = `lat=${mapBounds.lat}&lng=${mapBounds.lng}&radius=${(mapBounds.radius / 1000).toFixed(2)}`;
      } else if (mapBounds.type === "rectangle") {
        locationParam = `swlat=${mapBounds.swlat}&swlng=${mapBounds.swlng}&nelat=${mapBounds.nelat}&nelng=${mapBounds.nelng}`;
      }
    } else if (projectId) {
      // If project is selected, use project filtering
      locationParam = `project_id=${projectId}`;
    } else if (placeId && placeId !== "any") {
      // If place is selected, use place filtering
      locationParam = `place_id=${placeId}`;
    }

    // Build base URL with location param if present
    const baseUrl = `${API_BASE}/observations/species_counts?${locationParam}`;

    if (limit === "5000") {
      const getSpeciesCounts = (page = 1) =>
        fetch(
          `${baseUrl}&per_page=500&page=${page}${taxonParam}${captiveParam}${researchGrade}${threatened}${endemic}${verifiable}${languageParam}${monthParam}${dateParam}${excludeParam}`
        )
          .then((response) => response.json())
          .then((data) => data.results);

      const speciesCountsPromises = [];
      for (let i = 1; i <= 10; i++) {
        speciesCountsPromises.push(getSpeciesCounts(i));
      }
      const speciesCounts = await Promise.all([...speciesCountsPromises]);

      return speciesCounts.flat();
    } else if (limit === "1000") {
      const results = [];

      // First call: get first 500 species
      const url1 = `${baseUrl}&per_page=500${taxonParam}${captiveParam}${researchGrade}${threatened}${endemic}${verifiable}${languageParam}${monthParam}${dateParam}${excludeParam}`;
      const response1 = await fetch(url1);
      const data1 = await response1.json();
      results.push(...data1.results);

      // Second call: get next 500 species (page 2)
      const url2 = `${baseUrl}&per_page=500&page=2${taxonParam}${captiveParam}${researchGrade}${threatened}${endemic}${verifiable}${languageParam}${monthParam}${dateParam}${excludeParam}`;
      const response2 = await fetch(url2);
      const data2 = await response2.json();
      results.push(...data2.results);

      return results;
    } else {
      // Regular single API call for other limits
      const url = `${baseUrl}&per_page=${limit}${taxonParam}${captiveParam}${researchGrade}${threatened}${endemic}${verifiable}${languageParam}${monthParam}${dateParam}${excludeParam}`;
      const response = await fetch(url);
      const data = await response.json();

      return data.results;
    }
  }

  function updateStatus(observed, total) {
    observedCount.textContent = observed;
    totalCount.textContent = total;
    if (missingCount) {
      missingCount.textContent = total - observed;
    }
    const percent = total > 0 ? Math.round((observed / total) * 100) : 0;
    percentObserved.textContent = percent;
    progressBar.style.width = `${percent}%`;

    // Gold "collection complete" state on the banner
    const statusBar = document.getElementById("statusBar");
    if (statusBar) {
      statusBar.classList.toggle("complete", total > 0 && observed === total);
    }

    // Counts on the All / Missing / Observed filter buttons
    const countAll = document.getElementById("filterCountAll");
    const countMissing = document.getElementById("filterCountMissing");
    const countObserved = document.getElementById("filterCountObserved");
    if (countAll) countAll.textContent = total > 0 ? total : "";
    if (countMissing) countMissing.textContent = total > 0 ? total - observed : "";
    if (countObserved) countObserved.textContent = total > 0 ? observed : "";
  }

  function displaySpecies(species, userObservations) {
    let observed = 0;
    const total = species.length;

    species.forEach((specimen, index) => {
      const isObserved = userObservations.has(specimen.taxon.id);
      if (isObserved) observed++;

      const card = createSpeciesCard(specimen, isObserved, index);
      speciesGrid.appendChild(card);
    });

    updateStatus(observed, total);
    document.querySelector(".checkbox-container").style.display = "inline-flex";

    // Enable download button after successful search
    if (downloadButton) {
      downloadButton.disabled = false;
    }
  }

  function createSpeciesCard(specimen, isObserved, index) {
    const card = document.createElement("div");
    card.className = `species-card ${isObserved ? "observed" : ""}`;
    // Entrance stagger, capped so late cards in big result sets don't lag
    card.style.setProperty("--stagger", Math.min(index || 0, 20));

    // Create the iNaturalist URL for this species in the current place
    // Get selected months to include in URL
    const selectedMonths = getSelectedMonths();
    const monthParam = selectedMonths.length > 0 ? `&month=${selectedMonths.join(",")}` : "";
    const dateParam = buildDateRangeParams(getSelectedDateRange());

    const inatUrl = `https://www.inaturalist.org/observations?place_id=${placeIdInput.value}&taxon_id=${specimen.taxon.id}${monthParam}${dateParam}`;

    // Create status labels container
    const statusContainer = document.createElement("div");
    statusContainer.className = "species-status";

    // Add status labels based on taxon properties
    if (specimen.taxon.conservation_status) {
      const threatenedLabel = document.createElement("span");
      threatenedLabel.className = "status-label status-threatened";
      threatenedLabel.textContent = "Threatened";
      statusContainer.appendChild(threatenedLabel);
    }

    if (
      specimen.taxon.establishment_means &&
      specimen.taxon.establishment_means.establishment_means == "introduced"
    ) {
      const introducedLabel = document.createElement("span");
      introducedLabel.className = "status-label status-introduced";
      introducedLabel.textContent = "Introduced";
      statusContainer.appendChild(introducedLabel);
    }

    if (
      specimen.taxon.establishment_means &&
      specimen.taxon.establishment_means.establishment_means == "endemic"
    ) {
      const endemicLabel = document.createElement("span");
      endemicLabel.className = "status-label status-endemic";
      endemicLabel.textContent = "Endemic";
      statusContainer.appendChild(endemicLabel);
    }

    const imageUrl =
      specimen.taxon.default_photo?.medium_url ||
      "https://via.placeholder.com/300x200?text=No+Image";

    const entryNumber = `#${String((index || 0) + 1).padStart(3, "0")}`;

    card.innerHTML = `
      <a href="${escapeHtml(inatUrl)}" target="_blank" class="species-link">
        <div class="species-photo">
          <img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(specimen.taxon.name)}" loading="lazy" />
          <span class="entry-number">${entryNumber}</span>
        </div>
        <div class="species-info">
          <h3>${escapeHtml(specimen.taxon.preferred_common_name || specimen.taxon.name)}</h3>
        <p class="scientific-name">${escapeHtml(specimen.taxon.name)}</p>
        <p class="observations">Observations: ${specimen.count}</p>
        </div>
      </a>
    `;

    // Status pills overlay the photo's bottom edge
    const photoWrapper = card.querySelector(".species-photo");
    if (photoWrapper) {
      photoWrapper.appendChild(statusContainer);
    } else {
      card.insertBefore(statusContainer, card.firstChild);
    }

    return card;
  }

  function filterSpecies() {
    const cards = document.querySelectorAll(".species-card");

    cards.forEach((card) => {
      const observed = card.classList.contains("observed");
      if (speciesFilter === "missing") {
        card.style.display = observed ? "none" : "block";
      } else if (speciesFilter === "observed") {
        card.style.display = observed ? "block" : "none";
      } else {
        card.style.display = "block";
      }
    });
  }

  function updateLocationName() {
    const projectName = localStorage.getItem("inatProject");
    const placeName = placeNameInput.value.trim();

    if (projectName) {
      locationName.textContent = projectName;
    } else if (placeName) {
      locationName.textContent = placeName;
    } else {
      locationName.textContent = "The whole world";
    }
  }
  // search.js (loaded after this file) calls this from its place-suggestion
  // click handler via a typeof guard; expose it so that call actually runs.
  window.updateLocationName = updateLocationName;
});
