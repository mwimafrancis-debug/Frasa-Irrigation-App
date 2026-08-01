const appState = {
  mode: "login",
  currentUser: null,
  currentStep: 0,
  selectedSurveyId: null,
  trackingWatchId: null,
  lastBoundaryPoint: null,
  boundaryRejectedPoints: 0,
  boundaryPoints: [],
  gpsPoints: {},
  capturingPointId: null,
  captureSampleCount: 0,
  photos: {},
};

const stepTitles = [
  "Client information",
  "Garden boundary",
  "Key GPS points",
  "Photos",
  "Notes",
  "Review and save",
];

const gpsPointTypes = [
  { id: "waterSource", label: "Water source" },
  { id: "pumpLocation", label: "Pump location" },
  { id: "tankLocation", label: "Tank / reservoir location" },
  { id: "highestPoint", label: "Highest point" },
  { id: "lowestPoint", label: "Lowest point" },
  { id: "solarPanel", label: "Solar panel location" },
  { id: "accessRoad", label: "Access road point" },
  { id: "otherPoint", label: "Other key point" },
];

const photoTypes = [
  { id: "farmOverview", label: "Farm overview photo" },
  { id: "soil", label: "Soil photo" },
  { id: "accessRoad", label: "Access road photo" },
];

const inlinePhotoPointIds = new Set([
  "waterSource",
  "pumpLocation",
  "tankLocation",
  "highestPoint",
  "lowestPoint",
  "solarPanel",
  "otherPoint",
]);

const gpsSettings = {
  maxAccuracyMeters: 15,
  boundaryMinDistanceMeters: 1,
  keyPointSampleCount: 7,
  keyPointTimeoutMs: 30000,
  maxWalkingSpeedMetersPerSecond: 6,
};

const irrigationMethods = {
  drip: {
    label: "Drip irrigation",
    cropWaterLitersPerSquareMeterPerDay: 5,
    emitterSpacingMeters: 0.3,
    lateralSpacingFallbackMeters: 1,
    emitterFlowLph: 2,
    zoneAreaSquareMeters: 500,
    mainPipeSize: "50 mm HDPE",
    submainPipeSize: "32 mm HDPE",
    lateralPipeSize: "16 mm dripline",
  },
  sprinkler: {
    label: "Sprinkler irrigation",
    cropWaterLitersPerSquareMeterPerDay: 6,
    sprinklerSpacingMeters: 12,
    sprinklerFlowLph: 600,
    lateralSpacingFallbackMeters: 12,
    zoneAreaSquareMeters: 1200,
    mainPipeSize: "63 mm HDPE",
    submainPipeSize: "40 mm HDPE",
    lateralPipeSize: "32 mm HDPE",
  },
  "micro-sprinkler": {
    label: "Micro-sprinkler irrigation",
    cropWaterLitersPerSquareMeterPerDay: 5.5,
    sprinklerSpacingMeters: 4,
    sprinklerFlowLph: 70,
    lateralSpacingFallbackMeters: 4,
    zoneAreaSquareMeters: 700,
    mainPipeSize: "50 mm HDPE",
    submainPipeSize: "32 mm HDPE",
    lateralPipeSize: "20 mm PE pipe",
  },
  "hose-basin": {
    label: "Hose / basin irrigation",
    cropWaterLitersPerSquareMeterPerDay: 7,
    basinSpacingMeters: 1.5,
    zoneAreaSquareMeters: 800,
    mainPipeSize: "50 mm HDPE",
    submainPipeSize: "32 mm HDPE",
    lateralPipeSize: "25 mm delivery hose",
  },
};

const cropCategories = {
  vegetable: "Vegetable",
  coffee: "Coffee",
  banana: "Banana",
  other: "Other",
};

const cropIrrigationRules = {
  vegetable: {
    drip: {
      emitter: "Inline",
      emitterSpacingMeters: 0.3,
      dischargeLph: 2,
    },
  },
  coffee: {
    drip: {
      emitter: "Button Dripper",
      drippersPerPlant: 2,
    },
  },
  banana: {
    drip: {
      emitter: "Button Dripper",
      drippersPerPlant: 2,
    },
  },
};

function makeId() {
  if (
    window.crypto &&
    typeof window.crypto.randomUUID === "function"
  ) {
    return window.crypto.randomUUID();
  }

  return `id-${Date.now()}-${Math.random()
    .toString(16)
    .slice(2)}`;
}

async function hashPassword(password) {
  if (
    window.crypto?.subtle &&
    typeof TextEncoder !== "undefined"
  ) {
    const passwordBytes = new TextEncoder().encode(password);

    const digest = await window.crypto.subtle.digest(
      "SHA-256",
      passwordBytes,
    );

    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  // Compatibility fallback for older browsers.
  let hash = 2166136261;

  for (
    let index = 0;
    index < password.length;
    index += 1
  ) {
    hash ^= password.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return `fallback-${(hash >>> 0).toString(16)}`;
}

const els = {
  authView: document.querySelector("#authView"),
  dashboardView: document.querySelector("#dashboardView"),
  surveyDetailView: document.querySelector(
    "#surveyDetailView",
  ),
  surveyView: document.querySelector("#surveyView"),
  logoutButton: document.querySelector("#logoutButton"),
  showLogin: document.querySelector("#showLogin"),
  showSignup: document.querySelector("#showSignup"),
  authForm: document.querySelector("#authForm"),
  nameField: document.querySelector("#nameField"),
  fullName: document.querySelector("#fullName"),
  loginId: document.querySelector("#loginId"),
  password: document.querySelector("#password"),
  authSubmit: document.querySelector("#authSubmit"),
  authMessage: document.querySelector("#authMessage"),
  welcomeName: document.querySelector("#welcomeName"),
  newSurveyButton: document.querySelector(
    "#newSurveyButton",
  ),
  surveyCount: document.querySelector("#surveyCount"),
  surveyList: document.querySelector("#surveyList"),
  backFromDetail: document.querySelector(
    "#backFromDetail",
  ),
  detailTitle: document.querySelector("#detailTitle"),
  redoSurveyButton: document.querySelector(
    "#redoSurveyButton",
  ),
  downloadPdfButton: document.querySelector(
    "#downloadPdfButton",
  ),
  requestQuoteButton: document.querySelector(
    "#requestQuoteButton",
  ),
  surveyDetailContent: document.querySelector(
    "#surveyDetailContent",
  ),
  backToDashboard: document.querySelector(
    "#backToDashboard",
  ),
  stepCounter: document.querySelector("#stepCounter"),
  stepTitle: document.querySelector("#stepTitle"),
  progressBar: document.querySelector("#progressBar"),
  surveyForm: document.querySelector("#surveyForm"),
  prevStep: document.querySelector("#prevStep"),
  nextStep: document.querySelector("#nextStep"),
  boundaryTrackButton: document.querySelector(
    "#boundaryTrackButton",
  ),
  boundaryStatus: document.querySelector(
    "#boundaryStatus",
  ),
  boundaryPreview: document.querySelector(
    "#boundaryPreview",
  ),
  clientName: document.querySelector("#clientName"),
  clientPhone: document.querySelector("#clientPhone"),
  farmLocation: document.querySelector("#farmLocation"),
  mainCrop: document.querySelector("#mainCrop"),
  cropCategory: document.querySelector("#cropCategory"),
  irrigationMethod: document.querySelector(
    "#irrigationMethod",
  ),
  gardenSize: document.querySelector("#gardenSize"),
  gpsPointList: document.querySelector("#gpsPointList"),
  photoList: document.querySelector("#photoList"),
  clientInfoMessage: document.querySelector(
    "#clientInfoMessage",
  ),
  rowSpacing: document.querySelector("#rowSpacing"),
  plantSpacing: document.querySelector("#plantSpacing"),
  generalNotes: document.querySelector("#generalNotes"),
  staffNotes: document.querySelector("#staffNotes"),
  reviewSummary: document.querySelector(
    "#reviewSummary",
  ),
  saveSurveyButton: document.querySelector(
    "#saveSurveyButton",
  ),
  saveMessage: document.querySelector("#saveMessage"),
};

function readJsonStorage(key, fallback = []) {
  try {
    const rawValue = localStorage.getItem(key);

    return rawValue
      ? JSON.parse(rawValue)
      : fallback;
  } catch (error) {
    console.error(`Could not read ${key}:`, error);
    return fallback;
  }
}

function getUsers() {
  return readJsonStorage("frasaSurveyUsers", []);
}

function saveUsers(users) {
  localStorage.setItem(
    "frasaSurveyUsers",
    JSON.stringify(users),
  );
}

function getSurveys() {
  return readJsonStorage("frasaSurveys", []);
}

function saveSurveys(surveys) {
  localStorage.setItem(
    "frasaSurveys",
    JSON.stringify(surveys),
  );
}

function estimateStorageSize(value) {
  return Math.round(JSON.stringify(value).length / 1024);
}

function setMessage(element, text, type = "") {
  if (!element) return;

  element.textContent = text;
  element.className = `message ${type}`;
}

function showView(name) {
  [
    els.authView,
    els.dashboardView,
    els.surveyDetailView,
    els.surveyView,
  ]
    .filter(Boolean)
    .forEach((view) =>
      view.classList.remove("active"),
    );

  const selectedView = document.querySelector(
    `#${name}`,
  );

  if (!selectedView) {
    console.error(
      `View #${name} was not found in index.html.`,
    );
    return;
  }

  selectedView.classList.add("active");

  els.logoutButton?.classList.toggle(
    "hidden",
    name === "authView",
  );
}

function setAuthMode(mode) {
  appState.mode = mode;

  const isSignup = mode === "signup";

  els.showLogin.classList.toggle(
    "active",
    !isSignup,
  );

  els.showSignup.classList.toggle(
    "active",
    isSignup,
  );

  els.nameField.classList.toggle(
    "hidden",
    !isSignup,
  );

  els.authSubmit.textContent = isSignup
    ? "Create account"
    : "Log in";

  els.password.autocomplete = isSignup
    ? "new-password"
    : "current-password";

  setMessage(els.authMessage, "");
}

async function handleAuth(event) {
  event.preventDefault();

  const loginId = els.loginId.value
    .trim()
    .toLowerCase();

  const password = els.password.value;
  const users = getUsers();

  if (appState.mode === "signup") {
    const fullName = els.fullName.value.trim();

    if (!fullName || !loginId || !password) {
      setMessage(
        els.authMessage,
        "Please fill all account fields.",
        "error",
      );
      return;
    }

    if (password.length < 6) {
      setMessage(
        els.authMessage,
        "Use a password with at least 6 characters.",
        "error",
      );
      return;
    }

    if (
      users.some(
        (user) => user.loginId === loginId,
      )
    ) {
      setMessage(
        els.authMessage,
        "This account already exists. Log in instead.",
        "error",
      );
      return;
    }

    try {
      const passwordHash =
        await hashPassword(password);

      const user = {
        id: makeId(),
        fullName,
        loginId,
        passwordHash,
      };

      saveUsers([...users, user]);
      loginUser(user);
    } catch (error) {
      console.error(
        "Account creation failed:",
        error,
      );

      setMessage(
        els.authMessage,
        "Could not create the account. Try again.",
        "error",
      );
    }

    return;
  }

  const user = users.find(
    (item) => item.loginId === loginId,
  );

  if (!user) {
    setMessage(
      els.authMessage,
      "Account not found or password is incorrect.",
      "error",
    );
    return;
  }

  try {
    const passwordHash =
      await hashPassword(password);

    const matchesHashedPassword =
      user.passwordHash === passwordHash;

    const matchesLegacyPassword =
      user.password === password;

    if (
      !matchesHashedPassword &&
      !matchesLegacyPassword
    ) {
      setMessage(
        els.authMessage,
        "Account not found or password is incorrect.",
        "error",
      );
      return;
    }

    // Upgrade accounts created by the older version.
    if (matchesLegacyPassword) {
      user.passwordHash = passwordHash;
      delete user.password;
      saveUsers(users);
    }

    loginUser(user);
  } catch (error) {
    console.error("Login failed:", error);

    setMessage(
      els.authMessage,
      "Could not log in. Try again.",
      "error",
    );
  }
}

function loginUser(user) {
  appState.currentUser = user;

  sessionStorage.setItem(
    "frasaCurrentUserId",
    user.id,
  );

  els.authForm.reset();
  renderDashboard();
  showView("dashboardView");
}

function logout() {
  stopBoundaryTracking();

  appState.currentUser = null;

  sessionStorage.removeItem(
    "frasaCurrentUserId",
  );

  showView("authView");
}

function restoreSession() {
  const userId = sessionStorage.getItem(
    "frasaCurrentUserId",
  );

  const user = getUsers().find(
    (item) => item.id === userId,
  );

  if (user) {
    appState.currentUser = user;
    renderDashboard();
    showView("dashboardView");
  }
}

function renderDashboard() {
  const user = appState.currentUser;

  els.welcomeName.textContent = user
    ? `Hello, ${user.fullName}`
    : "Ready for field work";

  const surveys = getSurveys().filter(
    (survey) =>
      survey.createdBy === user?.id,
  );

  els.surveyCount.textContent = surveys.length;

  els.surveyList.innerHTML = surveys.length
    ? surveys
        .map(
          (survey) => `
      <div class="survey-item">
        <strong>${escapeHtml(
          survey.client.name || "Unnamed client",
        )}</strong>

        <span>
          ${escapeHtml(
            survey.client.location ||
              "Location not added",
          )} -
          ${new Date(
            survey.createdAt,
          ).toLocaleString()}
        </span>

        <span>
          ${survey.boundary.length} boundary points -
          ${Object.keys(survey.gpsPoints).length}
          GPS points
        </span>

        <button
          class="ghost-button wide"
          type="button"
          data-view-survey="${survey.id}"
        >
          View survey
        </button>
      </div>
    `,
        )
        .join("")
    : `
      <div class="survey-item">
        <strong>No saved surveys yet</strong>
        <span>
          Tap New Survey to start the first one.
        </span>
      </div>
    `;
}

function getSelectedSurvey() {
  return getSurveys().find(
    (survey) =>
      survey.id === appState.selectedSurveyId,
  );
}

function viewSurvey(id) {
  appState.selectedSurveyId = id;

  const survey = getSelectedSurvey();

  if (!survey) return;

  els.detailTitle.textContent =
    survey.client.name || "Survey details";

  renderSurveyDetail(survey);
  showView("surveyDetailView");
}

function renderSurveyDetail(survey) {
  const results =
    survey.calculations ||
    calculateSurveyResults(survey);

  els.surveyDetailContent.innerHTML = `
    <section class="card detail-card">
      <h3>Client / farmer</h3>

      <div class="detail-grid">
        ${detailRow(
          "Name",
          survey.client.name,
        )}

        ${detailRow(
          "Phone",
          survey.client.phone,
        )}

        ${detailRow(
          "Location",
          survey.client.location,
        )}

        ${detailRow(
          "Crop",
          survey.client.crop,
        )}

        ${detailRow(
          "Crop category",
          getCropCategoryLabel(
            survey.client.cropCategory,
          ),
        )}

        ${detailRow(
          "Irrigation method",
          getIrrigationMethodLabel(
            survey.client.irrigationMethod,
          ),
        )}

        ${detailRow(
          "Row spacing",
          survey.client.rowSpacing,
        )}

        ${detailRow(
          "Plant spacing",
          survey.client.plantSpacing,
        )}

        ${detailRow(
          "Garden size",
          survey.client.gardenSize,
        )}

        ${detailRow(
          "Saved",
          new Date(
            survey.createdAt,
          ).toLocaleString(),
        )}
      </div>
    </section>

    <section class="card detail-card">
      <h3>Survey Results</h3>
      ${renderSurveyResults(results)}
    </section>

    <section class="card detail-card">
      <h3>Automatic Irrigation Design</h3>
      ${renderDesignEngine(
        getSurveyDesign(survey, results),
      )}
    </section>

    <section class="card detail-card">
      <h3>Boundary</h3>

      <p class="help-text">
        ${survey.boundary.length}
        GPS boundary points captured.
      </p>

      <div class="mini-map">
        <svg
          viewBox="0 0 320 220"
          role="img"
          aria-label="Saved boundary preview"
        >
          ${drawBoundaryPreview(
            survey.boundary,
          )}
        </svg>
      </div>
    </section>

    <section class="card detail-card">
      <h3>GPS points</h3>

      <div class="detail-list">
        ${gpsPointTypes
          .map((item) =>
            savedGpsRow(
              item,
              survey.gpsPoints[item.id],
            ),
          )
          .join("")}
      </div>
    </section>

    <section class="card detail-card">
      <h3>Photos</h3>
      ${renderSavedPhotos(survey.photos)}
    </section>

    <section class="card detail-card">
      <h3>Notes</h3>

      ${detailRow(
        "General notes",
        survey.notes.general,
      )}

      ${detailRow(
        "Staff recommendation",
        survey.notes.staff,
      )}
    </section>
  `;
}

function detailRow(label, value) {
  return `
    <div class="detail-row">
      <strong>${escapeHtml(label)}</strong>
      <span>
        ${escapeHtml(value || "Not added")}
      </span>
    </div>
  `;
}

function resultRow(label, value, unit = "") {
  const shown = Number.isFinite(value)
    ? `${formatNumber(value)}${
        unit ? ` ${unit}` : ""
      }`
    : "Not available";

  return `
    <div class="result-row">
      <strong>${escapeHtml(label)}</strong>
      <span>${escapeHtml(shown)}</span>
    </div>
  `;
}

function getIrrigationMethodLabel(method) {
  return (
    irrigationMethods[method]?.label ||
    irrigationMethods.drip.label
  );
}

function getCropCategoryLabel(category) {
  return (
    cropCategories[category] ||
    cropCategories.other
  );
}

function getSurveyDesign(
  survey,
  results = calculateSurveyResults(survey),
) {
  if (survey.design?.emitter?.description) {
    return survey.design;
  }

  return generateIrrigationDesign(
    survey,
    results,
  );
}

function renderSurveyResults(results) {
  return `
    <div class="result-panel">
      <div>
        <h4>Garden size</h4>

        <div class="result-grid">
          ${resultRow(
            "Area",
            results.garden.areaSquareMeters,
            "sq m",
          )}

          ${resultRow(
            "Area",
            results.garden.areaAcres,
            "acres",
          )}

          ${resultRow(
            "Area",
            results.garden.areaHectares,
            "ha",
          )}

          ${resultRow(
            "Boundary perimeter",
            results.garden.perimeterMeters,
            "m",
          )}
        </div>
      </div>

      <div>
        <h4>Pipe distance checks</h4>

        <div class="result-grid">
          ${resultRow(
            "Water source to pump",
            results.distances
              .waterSourceToPump,
            "m",
          )}

          ${resultRow(
            "Pump to tank / reservoir",
            results.distances.pumpToTank,
            "m",
          )}

          ${resultRow(
            "Tank / reservoir to garden",
            results.distances.tankToGarden,
            "m",
          )}

          ${resultRow(
            "Water source directly to garden",
            results.distances
              .waterSourceToGarden,
            "m",
          )}
        </div>
      </div>

      <div>
        <h4>Elevation checks</h4>

        <div class="result-grid">
          ${resultRow(
            "Water source elevation",
            results.elevations.waterSource,
            "m",
          )}

          ${resultRow(
            "Pump elevation",
            results.elevations
              .pumpLocation,
            "m",
          )}

          ${resultRow(
            "Tank / reservoir elevation",
            results.elevations
              .tankLocation,
            "m",
          )}

          ${resultRow(
            "Highest point elevation",
            results.elevations
              .highestPoint,
            "m",
          )}

          ${resultRow(
            "Lowest point elevation",
            results.elevations.lowestPoint,
            "m",
          )}

          ${resultRow(
            "Water source to pump change",
            results.elevationDifferences
              .waterSourceToPump,
            "m",
          )}

          ${resultRow(
            "Pump to tank change",
            results.elevationDifferences
              .pumpToTank,
            "m",
          )}

          ${resultRow(
            "Tank to highest point change",
            results.elevationDifferences
              .tankToHighestPoint,
            "m",
          )}

          ${resultRow(
            "Tank to lowest point change",
            results.elevationDifferences
              .tankToLowestPoint,
            "m",
          )}

          ${resultRow(
            "Highest to lowest difference",
            results.elevationDifferences
              .highestToLowest,
            "m",
          )}
        </div>
      </div>
    </div>

    <p class="help-text">
      Distances are calculated from captured GPS
      points. Garden distances use the nearest
      captured boundary point.
    </p>
  `;
}

function renderDesignEngine(design) {
  return `
    <div class="design-summary">
      <div class="result-grid">
        ${detailRow(
          "Method",
          design.methodLabel,
        )}

        ${detailRow(
          "Estimated daily crop water",
          `${formatNumber(
            design.waterDemandLitersPerDay,
          )} L/day`,
        )}

        ${detailRow(
          "Estimated zones",
          design.zoneCount,
        )}

        ${detailRow(
          "Emitter type",
          design.emitter.type,
        )}

        ${detailRow(
          "Emitter rule",
          design.emitter.description,
        )}

        ${detailRow(
          "Main line",
          `${formatNumber(
            design.layout.mainLineMeters,
          )} m - ${
            design.layout.mainPipeSize
          }`,
        )}

        ${detailRow(
          "Submain line",
          `${formatNumber(
            design.layout.submainMeters,
          )} m - ${
            design.layout.submainPipeSize
          }`,
        )}

        ${detailRow(
          "Field laterals",
          `${formatNumber(
            design.layout.lateralMeters,
          )} m - ${
            design.layout.lateralPipeSize
          }`,
        )}
      </div>
    </div>

    <h4>Layout notes</h4>

    <ul class="design-list">
      ${design.layout.notes
        .map(
          (note) =>
            `<li>${escapeHtml(note)}</li>`,
        )
        .join("")}
    </ul>

    <h4>Required materials</h4>

    <div class="boq-table">
      <div class="boq-row boq-head">
        <strong>Material</strong>
        <span>Unit</span>
        <span>Quantity</span>
      </div>

      ${renderBoqRows(design.boq)}
    </div>

    ${
      design.quotationRequestedAt
        ? `
          <p class="message success">
            Quotation requested on
            ${new Date(
              design.quotationRequestedAt,
            ).toLocaleString()}.
          </p>
        `
        : ""
    }

    <p class="help-text">
      This is a preliminary automatic design
      estimate from survey data. A Frasa engineer
      should confirm pressure, available water
      flow, pump curve, filtration, and final
      quotation.
    </p>
  `;
}

function renderBoqRows(items) {
  return items
    .map(
      (item) => `
    <div class="boq-row">
      <strong>${escapeHtml(
        item.item,
      )}</strong>

      <span>${escapeHtml(
        item.unit,
      )}</span>

      <span>${formatNumber(
        item.quantity,
      )}</span>
    </div>
  `,
    )
    .join("");
}

function redoSelectedSurvey() {
  const survey = getSelectedSurvey();

  if (!survey) return;

  appState.selectedSurveyId = null;

  startNewSurvey();

  els.clientName.value =
    survey.client.name || "";

  els.clientPhone.value =
    survey.client.phone || "";

  els.farmLocation.value =
    survey.client.location || "";

  els.mainCrop.value =
    survey.client.crop || "";

  els.cropCategory.value =
    survey.client.cropCategory ||
    "vegetable";

  els.irrigationMethod.value =
    survey.client.irrigationMethod ||
    "drip";

  els.rowSpacing.value =
    survey.client.rowSpacing || "";

  els.plantSpacing.value =
    survey.client.plantSpacing || "";

  els.gardenSize.value =
    survey.client.gardenSize || "";

  setMessage(
    els.clientInfoMessage,
    "Farmer details copied. Capture the boundary and GPS points again.",
    "success",
  );
}

function printSelectedSurveyReport() {
  const survey = getSelectedSurvey();

  if (!survey) return;

  const reportWindow = window.open(
    "",
    "_blank",
  );

  if (!reportWindow) {
    alert(
      "The PDF window was blocked. Allow popups for this site and try again.",
    );
    return;
  }

  reportWindow.document.open();

  reportWindow.document.write(
    buildReportHtml(survey),
  );

  reportWindow.document.close();
  reportWindow.focus();

  setTimeout(
    () => reportWindow.print(),
    350,
  );
}

function requestSelectedSurveyQuotation() {
  const survey = getSelectedSurvey();

  if (!survey) return;

  const requestedAt =
    new Date().toISOString();

  const surveys = getSurveys();

  const updatedSurveys = surveys.map(
    (item) => {
      if (item.id !== survey.id) {
        return item;
      }

      const results =
        item.calculations ||
        calculateSurveyResults(item);

      const design = getSurveyDesign(
        item,
        results,
      );

      return {
        ...item,
        design: {
          ...design,
          quotationRequestedAt:
            requestedAt,
        },
      };
    },
  );

  saveSurveys(updatedSurveys);

  const updatedSurvey =
    updatedSurveys.find(
      (item) => item.id === survey.id,
    );

  if (!updatedSurvey) return;

  renderSurveyDetail(updatedSurvey);

  window.location.href =
    buildQuotationMailto(updatedSurvey);
}

function buildQuotationMailto(survey) {
  const results =
    survey.calculations ||
    calculateSurveyResults(survey);

  const design = getSurveyDesign(
    survey,
    results,
  );

  const lines = [
    "Hello Frasa Engineer,",
    "",
    "Please prepare a quotation for this irrigation survey.",
    "",
    `Farmer: ${
      survey.client.name || "Not added"
    }`,
    `Phone: ${
      survey.client.phone || "Not added"
    }`,
    `Location: ${
      survey.client.location || "Not added"
    }`,
    `Crop: ${
      survey.client.crop || "Not added"
    }`,
    `Crop category: ${getCropCategoryLabel(
      survey.client.cropCategory,
    )}`,
    `Irrigation method: ${
      design.methodLabel
    }`,
    `Emitter rule: ${
      design.emitter.description
    }`,
    `Area: ${
      Number.isFinite(
        results.garden.areaSquareMeters,
      )
        ? `${formatNumber(
            results.garden
              .areaSquareMeters,
          )} sq m`
        : "Not available"
    }`,
    `Daily water demand estimate: ${formatNumber(
      design.waterDemandLitersPerDay,
    )} L/day`,
    `Zones: ${design.zoneCount}`,
    "",
    "Required materials:",
    ...design.boq.map(
      (item) =>
        `- ${item.item}: ${formatNumber(
          item.quantity,
        )} ${item.unit}`,
    ),
    "",
    "Please confirm engineering details, availability, and pricing.",
  ];

  const subject = encodeURIComponent(
    `Quotation request - ${
      survey.client.name ||
      "Irrigation survey"
    }`,
  );

  const body = encodeURIComponent(
    lines.join("\n"),
  );

  return `mailto:?subject=${subject}&body=${body}`;
}

function buildReportHtml(survey) {
  const results =
    survey.calculations ||
    calculateSurveyResults(survey);

  const design = getSurveyDesign(
    survey,
    results,
  );

  return `<!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />

        <meta
          name="viewport"
          content="width=device-width, initial-scale=1"
        />

        <title>
          Frasa Survey Report -
          ${escapeHtml(
            survey.client.name || "Survey",
          )}
        </title>

        <style>
          body {
            font-family: Arial, sans-serif;
            color: #17211b;
            margin: 28px;
            line-height: 1.35;
          }

          h1 {
            margin: 0 0 6px;
            font-size: 24px;
          }

          h2 {
            margin: 22px 0 10px;
            font-size: 17px;
            border-bottom: 1px solid #d8e3dc;
            padding-bottom: 6px;
          }

          h3 {
            margin: 14px 0 8px;
            font-size: 14px;
          }

          p {
            margin: 4px 0;
          }

          .meta {
            color: #5d6b62;
            margin-bottom: 18px;
          }

          .grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px 16px;
          }

          .row {
            border-bottom: 1px solid #edf2ee;
            padding: 7px 0;
          }

          .row strong {
            display: block;
            font-size: 12px;
            color: #5d6b62;
          }

          .row span {
            display: block;
            margin-top: 2px;
          }

          svg {
            width: 100%;
            max-width: 520px;
            border: 1px solid #d8e3dc;
            border-radius: 8px;
          }

          .photos {
            display: grid;
            grid-template-columns:
              repeat(3, 1fr);
            gap: 8px;
            margin-bottom: 12px;
          }

          .photos img {
            width: 100%;
            aspect-ratio: 1;
            object-fit: cover;
            border: 1px solid #d8e3dc;
            border-radius: 6px;
          }

          @media print {
            body {
              margin: 16mm;
            }

            button {
              display: none;
            }
          }
        </style>
      </head>

      <body>
        <h1>
          Frasa Irrigation Survey Report
        </h1>

        <p class="meta">
          Saved
          ${new Date(
            survey.createdAt,
          ).toLocaleString()}
        </p>

        <h2>Client / Farmer</h2>

        <div class="grid">
          ${reportRow(
            "Name",
            survey.client.name,
          )}

          ${reportRow(
            "Phone",
            survey.client.phone,
          )}

          ${reportRow(
            "Location",
            survey.client.location,
          )}

          ${reportRow(
            "Crop",
            survey.client.crop,
          )}

          ${reportRow(
            "Crop category",
            getCropCategoryLabel(
              survey.client.cropCategory,
            ),
          )}

          ${reportRow(
            "Irrigation method",
            getIrrigationMethodLabel(
              survey.client
                .irrigationMethod,
            ),
          )}

          ${reportRow(
            "Row spacing",
            survey.client.rowSpacing,
          )}

          ${reportRow(
            "Plant spacing",
            survey.client.plantSpacing,
          )}

          ${reportRow(
            "Garden size",
            survey.client.gardenSize,
          )}
        </div>

        <h2>Survey Results</h2>

        ${buildReportResults(results)}

        <h2>
          Automatic Irrigation Design
        </h2>

        ${buildReportDesign(design)}

        <h2>Boundary</h2>

        <p>
          ${survey.boundary.length}
          GPS boundary points captured.
        </p>

        <svg viewBox="0 0 320 220">
          ${drawBoundaryPreview(
            survey.boundary,
          )}
        </svg>

        <h2>GPS Points</h2>

        <div class="grid">
          ${gpsPointTypes
            .map((item) =>
              reportRow(
                item.label,
                survey.gpsPoints[item.id]
                  ? formatPoint(
                      survey.gpsPoints[
                        item.id
                      ],
                    )
                  : "Not captured",
              ),
            )
            .join("")}
        </div>

        <h2>Photos</h2>

        ${buildReportPhotos(
          survey.photos,
        )}

        <h2>Notes</h2>

        ${reportRow(
          "General notes",
          survey.notes.general,
        )}

        ${reportRow(
          "Staff recommendation",
          survey.notes.staff,
        )}
      </body>
    </html>`;
}

function buildReportResults(results) {
  return `
    <h3>Garden size</h3>

    <div class="grid">
      ${reportResultRow(
        "Area",
        results.garden.areaSquareMeters,
        "sq m",
      )}

      ${reportResultRow(
        "Area",
        results.garden.areaAcres,
        "acres",
      )}

      ${reportResultRow(
        "Area",
        results.garden.areaHectares,
        "ha",
      )}

      ${reportResultRow(
        "Boundary perimeter",
        results.garden.perimeterMeters,
        "m",
      )}
    </div>

    <h3>Pipe distance checks</h3>

    <div class="grid">
      ${reportResultRow(
        "Water source to pump",
        results.distances
          .waterSourceToPump,
        "m",
      )}

      ${reportResultRow(
        "Pump to tank / reservoir",
        results.distances.pumpToTank,
        "m",
      )}

      ${reportResultRow(
        "Tank / reservoir to garden",
        results.distances.tankToGarden,
        "m",
      )}

      ${reportResultRow(
        "Water source directly to garden",
        results.distances
          .waterSourceToGarden,
        "m",
      )}
    </div>

    <h3>Elevation checks</h3>

    <div class="grid">
      ${reportResultRow(
        "Water source elevation",
        results.elevations.waterSource,
        "m",
      )}

      ${reportResultRow(
        "Pump elevation",
        results.elevations.pumpLocation,
        "m",
      )}

      ${reportResultRow(
        "Tank / reservoir elevation",
        results.elevations.tankLocation,
        "m",
      )}

      ${reportResultRow(
        "Highest point elevation",
        results.elevations.highestPoint,
        "m",
      )}

      ${reportResultRow(
        "Lowest point elevation",
        results.elevations.lowestPoint,
        "m",
      )}

      ${reportResultRow(
        "Water source to pump change",
        results.elevationDifferences
          .waterSourceToPump,
        "m",
      )}

      ${reportResultRow(
        "Pump to tank change",
        results.elevationDifferences
          .pumpToTank,
        "m",
      )}

      ${reportResultRow(
        "Tank to highest point change",
        results.elevationDifferences
          .tankToHighestPoint,
        "m",
      )}

      ${reportResultRow(
        "Tank to lowest point change",
        results.elevationDifferences
          .tankToLowestPoint,
        "m",
      )}

      ${reportResultRow(
        "Highest to lowest difference",
        results.elevationDifferences
          .highestToLowest,
        "m",
      )}
    </div>
  `;
}

function buildReportDesign(design) {
  return `
    <div class="grid">
      ${reportRow(
        "Method",
        design.methodLabel,
      )}

      ${reportRow(
        "Estimated daily crop water",
        `${formatNumber(
          design.waterDemandLitersPerDay,
        )} L/day`,
      )}

      ${reportRow(
        "Estimated zones",
        design.zoneCount,
      )}

      ${reportRow(
        "Emitter type",
        design.emitter.type,
      )}

      ${reportRow(
        "Emitter rule",
        design.emitter.description,
      )}

      ${reportRow(
        "Main line",
        `${formatNumber(
          design.layout.mainLineMeters,
        )} m - ${
          design.layout.mainPipeSize
        }`,
      )}

      ${reportRow(
        "Submain line",
        `${formatNumber(
          design.layout.submainMeters,
        )} m - ${
          design.layout.submainPipeSize
        }`,
      )}

      ${reportRow(
        "Field laterals",
        `${formatNumber(
          design.layout.lateralMeters,
        )} m - ${
          design.layout.lateralPipeSize
        }`,
      )}
    </div>

    <h3>Required materials</h3>

    <div class="grid">
      ${design.boq
        .map((item) =>
          reportRow(
            item.item,
            `${formatNumber(
              item.quantity,
            )} ${item.unit}`,
          ),
        )
        .join("")}
    </div>
  `;
}

function reportResultRow(
  label,
  value,
  unit = "",
) {
  const shown = Number.isFinite(value)
    ? `${formatNumber(value)}${
        unit ? ` ${unit}` : ""
      }`
    : "Not available";

  return reportRow(label, shown);
}

function reportRow(label, value) {
  return `
    <div class="row">
      <strong>${escapeHtml(label)}</strong>
      <span>
        ${escapeHtml(value || "Not added")}
      </span>
    </div>
  `;
}

function buildReportPhotos(photos = {}) {
  const entries = Object.entries(
    photos,
  ).filter(
    ([, items]) =>
      Array.isArray(items) &&
      items.length,
  );

  if (!entries.length) {
    return `<p>No photos added.</p>`;
  }

  return entries
    .map(
      ([type, items]) => `
    <p>
      <strong>
        ${escapeHtml(
          getPhotoLabel(type),
        )}
      </strong>
    </p>

    <div class="photos">
      ${items
        .map(
          (src) => `
        <img
          src="${src}"
          alt="${escapeHtml(
            getPhotoLabel(type),
          )}"
        />
      `,
        )
        .join("")}
    </div>
  `,
    )
    .join("");
}

function savedGpsRow(item, point) {
  return `
    <div class="detail-row">
      <strong>
        ${escapeHtml(item.label)}
      </strong>

      <span>
        ${
          point
            ? escapeHtml(formatPoint(point))
            : "Not captured"
        }
      </span>
    </div>
  `;
}

function renderSavedPhotos(photos = {}) {
  const entries = Object.entries(
    photos,
  ).filter(
    ([, items]) =>
      Array.isArray(items) &&
      items.length,
  );

  if (!entries.length) {
    return `
      <p class="help-text">
        No photos added.
      </p>
    `;
  }

  return entries
    .map(
      ([type, items]) => `
    <div class="saved-photo-group">
      <strong>
        ${escapeHtml(
          getPhotoLabel(type),
        )}
      </strong>

      <div class="photo-preview">
        ${items
          .map(
            (src) => `
          <img
            src="${src}"
            alt="${escapeHtml(
              getPhotoLabel(type),
            )}"
          />
        `,
          )
          .join("")}
      </div>
    </div>
  `,
    )
    .join("");
}

function getPhotoLabel(type) {
  const gpsType = gpsPointTypes.find(
    (item) => item.id === type,
  );

  const photoType = photoTypes.find(
    (item) => item.id === type,
  );

  return (
    photoType?.label ||
    gpsType?.label ||
    type
  );
}

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[char],
  );
}

function startNewSurvey() {
  stopBoundaryTracking();

  appState.currentStep = 0;
  appState.boundaryPoints = [];
  appState.boundaryRejectedPoints = 0;
  appState.gpsPoints = {};
  appState.capturingPointId = null;
  appState.captureSampleCount = 0;
  appState.photos = {};
  appState.lastBoundaryPoint = null;

  els.surveyForm.reset();

  setMessage(els.saveMessage, "");

  renderGpsPointList();
  renderPhotoList();
  renderBoundary();
  updateStep();

  showView("surveyView");
}

function updateStep() {
  document
    .querySelectorAll(".wizard-step")
    .forEach((step, index) => {
      step.classList.toggle(
        "active",
        index === appState.currentStep,
      );
    });

  els.stepCounter.textContent =
    `Step ${appState.currentStep + 1} of ${stepTitles.length}`;

  els.stepTitle.textContent =
    stepTitles[appState.currentStep];

  els.progressBar.style.width =
    `${((appState.currentStep + 1) /
      stepTitles.length) *
      100}%`;

  els.prevStep.disabled =
    appState.currentStep === 0;

  els.nextStep.classList.toggle(
    "hidden",
    appState.currentStep ===
      stepTitles.length - 1,
  );

  if (
    appState.currentStep ===
    stepTitles.length - 1
  ) {
    renderReview();
  }
}

function nextStep() {
  if (
    appState.currentStep === 0 &&
    !validateClientInfo()
  ) {
    return;
  }

  appState.currentStep = Math.min(
    appState.currentStep + 1,
    stepTitles.length - 1,
  );

  updateStep();
}

function validateClientInfo() {
  const missing = [];

  if (!els.clientName.value.trim()) {
    missing.push("farmer name");
  }

  if (!els.clientPhone.value.trim()) {
    missing.push("phone number");
  }

  if (!els.farmLocation.value.trim()) {
    missing.push("farm location");
  }

  if (missing.length) {
    setMessage(
      els.clientInfoMessage,
      `Please add ${missing.join(
        ", ",
      )} before continuing.`,
      "error",
    );

    const firstMissing =
      !els.clientName.value.trim()
        ? els.clientName
        : !els.clientPhone.value.trim()
          ? els.clientPhone
          : els.farmLocation;

    firstMissing.focus();

    return false;
  }

  setMessage(els.clientInfoMessage, "");

  return true;
}

function prevStep() {
  appState.currentStep = Math.max(
    appState.currentStep - 1,
    0,
  );

  updateStep();
}

function requireGps() {
  if (!navigator.geolocation) {
    alert(
      "GPS is not available in this browser. Please use a phone with location access.",
    );

    return false;
  }

  return true;
}

function makePoint(position) {
  return {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy,
    altitude: position.coords.altitude,
    timestamp:
      position.timestamp || Date.now(),
    capturedAt: new Date().toISOString(),
  };
}

function distanceMeters(a, b) {
  const radius = 6371000;

  const dLat =
    ((b.latitude - a.latitude) *
      Math.PI) /
    180;

  const dLng =
    ((b.longitude - a.longitude) *
      Math.PI) /
    180;

  const lat1 =
    (a.latitude * Math.PI) / 180;

  const lat2 =
    (b.latitude * Math.PI) / 180;

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) *
      Math.cos(lat2) *
      Math.sin(dLng / 2) ** 2;

  return (
    2 *
    radius *
    Math.asin(Math.sqrt(h))
  );
}

function formatNumber(value) {
  if (!Number.isFinite(value)) {
    return "";
  }

  if (Math.abs(value) >= 100) {
    return value.toLocaleString(
      undefined,
      {
        maximumFractionDigits: 0,
      },
    );
  }

  if (Math.abs(value) >= 10) {
    return value.toLocaleString(
      undefined,
      {
        maximumFractionDigits: 1,
      },
    );
  }

  return value.toLocaleString(
    undefined,
    {
      maximumFractionDigits: 2,
    },
  );
}

function hasGoodAccuracy(point) {
  return (
    Number.isFinite(point.accuracy) &&
    point.accuracy <=
      gpsSettings.maxAccuracyMeters
  );
}

function accuracyText(point) {
  return Number.isFinite(point.accuracy)
    ? `GPS accuracy +/-${Math.round(
        point.accuracy,
      )} m`
    : "GPS accuracy unknown";
}

function isLikelyGpsJump(
  lastPoint,
  nextPoint,
) {
  if (
    !lastPoint?.timestamp ||
    !nextPoint?.timestamp
  ) {
    return false;
  }

  const seconds = Math.max(
    1,
    (nextPoint.timestamp -
      lastPoint.timestamp) /
      1000,
  );

  const speed =
    distanceMeters(
      lastPoint,
      nextPoint,
    ) / seconds;

  return (
    speed >
    gpsSettings
      .maxWalkingSpeedMetersPerSecond
  );
}

function averagePoints(points) {
  const count = points.length;

  const altitudeValues = points
    .map((point) => point.altitude)
    .filter(Number.isFinite);

  return {
    latitude:
      points.reduce(
        (sum, point) =>
          sum + point.latitude,
        0,
      ) / count,

    longitude:
      points.reduce(
        (sum, point) =>
          sum + point.longitude,
        0,
      ) / count,

    accuracy:
      points.reduce(
        (sum, point) =>
          sum + point.accuracy,
        0,
      ) / count,

    altitude: altitudeValues.length
      ? altitudeValues.reduce(
          (sum, altitude) =>
            sum + altitude,
          0,
        ) / altitudeValues.length
      : null,

    sampleCount: count,

    capturedAt:
      new Date().toISOString(),
  };
}

function calculateSurveyResults(survey) {
  const boundary = Array.isArray(
    survey.boundary,
  )
    ? survey.boundary
    : [];

  const gps = survey.gpsPoints || {};

  const garden =
    calculateBoundaryMetrics(boundary);

  return {
    garden: {
      areaSquareMeters:
        garden.areaSquareMeters,

      areaAcres:
        garden.areaSquareMeters /
        4046.8564224,

      areaHectares:
        garden.areaSquareMeters /
        10000,

      perimeterMeters:
        garden.perimeterMeters,
    },

    distances: {
      waterSourceToPump:
        pointDistance(
          gps.waterSource,
          gps.pumpLocation,
        ),

      pumpToTank:
        pointDistance(
          gps.pumpLocation,
          gps.tankLocation,
        ),

      tankToGarden:
        distanceToGarden(
          gps.tankLocation,
          boundary,
        ),

      waterSourceToGarden:
        distanceToGarden(
          gps.waterSource,
          boundary,
        ),
    },

    elevations: {
      waterSource:
        pointAltitude(
          gps.waterSource,
        ),

      pumpLocation:
        pointAltitude(
          gps.pumpLocation,
        ),

      tankLocation:
        pointAltitude(
          gps.tankLocation,
        ),

      highestPoint:
        pointAltitude(
          gps.highestPoint,
        ),

      lowestPoint:
        pointAltitude(
          gps.lowestPoint,
        ),
    },

    elevationDifferences: {
      waterSourceToPump:
        altitudeDifference(
          gps.waterSource,
          gps.pumpLocation,
        ),

      pumpToTank:
        altitudeDifference(
          gps.pumpLocation,
          gps.tankLocation,
        ),

      tankToHighestPoint:
        altitudeDifference(
          gps.tankLocation,
          gps.highestPoint,
        ),

      tankToLowestPoint:
        altitudeDifference(
          gps.tankLocation,
          gps.lowestPoint,
        ),

      highestToLowest:
        altitudeDifference(
          gps.lowestPoint,
          gps.highestPoint,
        ),
    },
  };
}

function generateIrrigationDesign(
  survey,
  results = calculateSurveyResults(survey),
) {
  const methodKey =
    irrigationMethods[
      survey.client?.irrigationMethod
    ]
      ? survey.client.irrigationMethod
      : "drip";

  const method =
    irrigationMethods[methodKey];

  const cropCategory =
    cropCategories[
      survey.client?.cropCategory
    ]
      ? survey.client.cropCategory
      : "other";

  const emitterRule = getEmitterRule(
    cropCategory,
    methodKey,
    method,
  );

  const area = Number.isFinite(
    results.garden.areaSquareMeters,
  )
    ? results.garden.areaSquareMeters
    : parseGardenSizeToSquareMeters(
        survey.client?.gardenSize,
      );

  const designArea =
    Number.isFinite(area) && area > 0
      ? area
      : 0;

  const perimeter = Number.isFinite(
    results.garden.perimeterMeters,
  )
    ? results.garden.perimeterMeters
    : Math.sqrt(designArea) * 4;

  const sourceToPump = cleanDistance(
    results.distances
      .waterSourceToPump,
  );

  const pumpToTank = cleanDistance(
    results.distances.pumpToTank,
  );

  const tankToGarden = cleanDistance(
    results.distances.tankToGarden,
  );

  const mainLineMeters = Math.ceil(
    (sourceToPump +
      pumpToTank +
      tankToGarden) *
      1.1,
  );

  const submainMeters = Math.ceil(
    Math.max(
      Math.sqrt(designArea),
      perimeter * 0.25,
    ),
  );

  const rowSpacing =
    parseSpacingMeters(
      survey.client?.rowSpacing,
    ) ||
    method.lateralSpacingFallbackMeters ||
    1;

  const plantSpacing =
    parseSpacingMeters(
      survey.client?.plantSpacing,
    );

  const lateralMeters =
    estimateLateralMeters(
      methodKey,
      method,
      designArea,
      rowSpacing,
    );

  const zoneCount = Math.max(
    1,
    Math.ceil(
      designArea /
        method.zoneAreaSquareMeters,
    ),
  );

  const waterDemandLitersPerDay =
    Math.ceil(
      designArea *
        method
          .cropWaterLitersPerSquareMeterPerDay,
    );

  const cropCount =
    estimateCropOrOutletCount(
      methodKey,
      method,
      designArea,
      rowSpacing,
      plantSpacing,
      emitterRule,
    );

  const boq = buildBoq({
    methodKey,
    method,
    emitterRule,
    mainLineMeters,
    submainMeters,
    lateralMeters,
    cropCount,
    zoneCount,
  });

  return {
    generatedAt:
      new Date().toISOString(),

    method: methodKey,

    methodLabel: method.label,

    cropCategory,

    designAreaSquareMeters:
      designArea,

    waterDemandLitersPerDay,

    zoneCount,

    emitter: {
      type: emitterRule.emitter,

      spacingMeters:
        emitterRule
          .emitterSpacingMeters ||
        null,

      dischargeLph:
        emitterRule.dischargeLph ||
        null,

      drippersPerPlant:
        emitterRule.drippersPerPlant ||
        null,

      description:
        describeEmitterRule(
          emitterRule,
        ),
    },

    layout: {
      mainLineMeters,

      submainMeters,

      lateralMeters,

      mainPipeSize:
        method.mainPipeSize,

      submainPipeSize:
        method.submainPipeSize,

      lateralPipeSize:
        method.lateralPipeSize,

      notes: buildLayoutNotes(
        methodKey,
        method,
        emitterRule,
        designArea,
        rowSpacing,
        zoneCount,
      ),
    },

    boq,

    quotationRequestedAt:
      survey.design
        ?.quotationRequestedAt ||
      null,
  };
}

function getEmitterRule(
  cropCategory,
  methodKey,
  method,
) {
  if (
    cropIrrigationRules[
      cropCategory
    ]?.[methodKey]
  ) {
    return cropIrrigationRules[
      cropCategory
    ][methodKey];
  }

  if (methodKey === "drip") {
    return {
      emitter: "Inline",

      emitterSpacingMeters:
        method.emitterSpacingMeters,

      dischargeLph:
        method.emitterFlowLph,
    };
  }

  if (
    methodKey === "sprinkler" ||
    methodKey === "micro-sprinkler"
  ) {
    return {
      emitter:
        methodKey === "sprinkler"
          ? "Sprinkler"
          : "Micro-sprinkler",

      emitterSpacingMeters:
        method.sprinklerSpacingMeters,

      dischargeLph:
        method.sprinklerFlowLph,
    };
  }

  return {
    emitter:
      "Hose delivery point",

    emitterSpacingMeters:
      method.basinSpacingMeters,
  };
}

function describeEmitterRule(rule) {
  if (rule.drippersPerPlant) {
    return `${rule.emitter}, ${rule.drippersPerPlant} per plant`;
  }

  if (
    rule.emitterSpacingMeters &&
    rule.dischargeLph
  ) {
    return `${rule.emitter}, ${formatNumber(
      rule.emitterSpacingMeters *
        100,
    )} cm spacing, ${formatNumber(
      rule.dischargeLph,
    )} L/hr`;
  }

  if (rule.emitterSpacingMeters) {
    return `${rule.emitter}, ${formatNumber(
      rule.emitterSpacingMeters,
    )} m spacing`;
  }

  return rule.emitter;
}

function cleanDistance(value) {
  return Number.isFinite(value)
    ? value
    : 0;
}

function parseSpacingMeters(value) {
  if (!value) {
    return Number.NaN;
  }

  const normalized = String(value)
    .trim()
    .toLowerCase();

  const number = Number.parseFloat(
    normalized.replace(",", "."),
  );

  if (
    !Number.isFinite(number) ||
    number <= 0
  ) {
    return Number.NaN;
  }

  if (normalized.includes("cm")) {
    return number / 100;
  }

  return number;
}

function parseGardenSizeToSquareMeters(
  value,
) {
  if (!value) {
    return Number.NaN;
  }

  const normalized = String(value)
    .trim()
    .toLowerCase();

  const number = Number.parseFloat(
    normalized.replace(",", "."),
  );

  if (
    !Number.isFinite(number) ||
    number <= 0
  ) {
    return Number.NaN;
  }

  if (
    normalized.includes("acre")
  ) {
    return number * 4046.8564224;
  }

  if (
    normalized.includes("ha") ||
    normalized.includes("hectare")
  ) {
    return number * 10000;
  }

  if (
    normalized.includes("sqm") ||
    normalized.includes("sq m") ||
    normalized.includes("m2")
  ) {
    return number;
  }

  return Number.NaN;
}

function estimateLateralMeters(
  methodKey,
  method,
  area,
  rowSpacing,
) {
  if (!area) return 0;

  if (methodKey === "hose-basin") {
    return Math.ceil(
      Math.sqrt(area) * 2,
    );
  }

  return Math.ceil(
    area /
      Math.max(
        rowSpacing ||
          method
            .lateralSpacingFallbackMeters,
        0.1,
      ),
  );
}

function estimateCropOrOutletCount(
  methodKey,
  method,
  area,
  rowSpacing,
  plantSpacing,
  emitterRule,
) {
  if (!area) return 0;

  if (methodKey === "drip") {
    if (
      emitterRule.drippersPerPlant
    ) {
      const plantCount =
        estimatePlantCount(
          area,
          rowSpacing,
          plantSpacing,
        );

      return Math.ceil(
        plantCount *
          emitterRule
            .drippersPerPlant,
      );
    }

    const spacing =
      emitterRule
        .emitterSpacingMeters ||
      method.emitterSpacingMeters;

    return Math.ceil(
      area /
        Math.max(rowSpacing, 0.1) /
        spacing,
    );
  }

  if (
    methodKey === "sprinkler" ||
    methodKey === "micro-sprinkler"
  ) {
    return Math.ceil(
      area /
        (method
          .sprinklerSpacingMeters **
          2),
    );
  }

  return Math.ceil(
    area /
      (method.basinSpacingMeters **
        2),
  );
}

function estimatePlantCount(
  area,
  rowSpacing,
  plantSpacing,
) {
  const safeRowSpacing = Math.max(
    rowSpacing || 1,
    0.1,
  );

  const safePlantSpacing = Math.max(
    plantSpacing || safeRowSpacing,
    0.1,
  );

  return Math.ceil(
    area /
      (safeRowSpacing *
        safePlantSpacing),
  );
}

function buildBoq({
  methodKey,
  method,
  emitterRule,
  mainLineMeters,
  submainMeters,
  lateralMeters,
  cropCount,
  zoneCount,
}) {
  const methodItem =
    methodKey === "drip"
      ? {
          item:
            `${emitterRule.emitter} emitters / outlets`,
          quantity: cropCount,
          unit: "pcs",
        }
      : methodKey === "hose-basin"
        ? {
            item:
              "Hose delivery sets",
            quantity: Math.max(
              1,
              Math.ceil(
                cropCount / 120,
              ),
            ),
            unit: "sets",
          }
        : {
            item:
              "Sprinklers / micro-sprinklers",
            quantity: cropCount,
            unit: "pcs",
          };

  return [
    {
      item: method.mainPipeSize,
      quantity: mainLineMeters,
      unit: "m",
    },

    {
      item: method.submainPipeSize,
      quantity: submainMeters,
      unit: "m",
    },

    {
      item: method.lateralPipeSize,
      quantity: lateralMeters,
      unit: "m",
    },

    methodItem,

    {
      item: "Control valves",
      quantity: zoneCount,
      unit: "pcs",
    },

    {
      item: "Filter unit",
      quantity: 1,
      unit: "pc",
    },

    {
      item:
        "Fittings and connectors allowance",
      quantity: 1,
      unit: "allowance",
    },
  ];
}

function buildLayoutNotes(
  methodKey,
  method,
  emitterRule,
  area,
  rowSpacing,
  zoneCount,
) {
  const notes = [
    `Use ${method.mainPipeSize} for source/pump/tank/garden connection and ${method.submainPipeSize} for distribution.`,

    `Divide the field into about ${zoneCount} operating zone(s) for easier pressure and flow control.`,
  ];

  if (methodKey === "drip") {
    notes.push(
      `Lay ${method.lateralPipeSize} along crop rows at about ${formatNumber(
        rowSpacing,
      )} m row spacing.`,
    );

    notes.push(
      `Emitter rule: ${describeEmitterRule(
        emitterRule,
      )}.`,
    );
  } else if (
    methodKey === "sprinkler" ||
    methodKey === "micro-sprinkler"
  ) {
    notes.push(
      `Place sprinklers on an approximate ${formatNumber(
        method
          .sprinklerSpacingMeters,
      )} m by ${formatNumber(
        method
          .sprinklerSpacingMeters,
      )} m grid.`,
    );
  } else {
    notes.push(
      "Provide hose delivery points so the farmer can irrigate basins/sections from short hose runs.",
    );
  }

  if (!area) {
    notes.push(
      "Area was not available from GPS/garden size, so quantities may show low or zero until boundary data is captured.",
    );
  }

  return notes;
}

function calculateBoundaryMetrics(
  points,
) {
  if (points.length < 3) {
    return {
      areaSquareMeters:
        Number.NaN,

      perimeterMeters:
        points.length > 1
          ? calculateTrackLength(
              points,
              false,
            )
          : Number.NaN,
    };
  }

  const origin = points[0];

  const projected = points.map(
    (point) =>
      projectPointToMeters(
        point,
        origin,
      ),
  );

  const areaSquareMeters =
    Math.abs(
      projected.reduce(
        (sum, point, index) => {
          const next =
            projected[
              (index + 1) %
                projected.length
            ];

          return (
            sum +
            point.x * next.y -
            next.x * point.y
          );
        },
        0,
      ),
    ) / 2;

  return {
    areaSquareMeters,

    perimeterMeters:
      calculateTrackLength(
        points,
        true,
      ),
  };
}

function projectPointToMeters(
  point,
  origin,
) {
  const metersPerDegreeLat = 111320;

  const originLatRad =
    (origin.latitude * Math.PI) /
    180;

  return {
    x:
      (point.longitude -
        origin.longitude) *
      metersPerDegreeLat *
      Math.cos(originLatRad),

    y:
      (point.latitude -
        origin.latitude) *
      metersPerDegreeLat,
  };
}

function calculateTrackLength(
  points,
  closeTrack,
) {
  const segmentCount = closeTrack
    ? points.length
    : points.length - 1;

  return Array.from({
    length: segmentCount,
  }).reduce(
    (sum, _, index) => {
      const next =
        points[
          (index + 1) %
            points.length
        ];

      return (
        sum +
        distanceMeters(
          points[index],
          next,
        )
      );
    },
    0,
  );
}

function pointDistance(a, b) {
  return a && b
    ? distanceMeters(a, b)
    : Number.NaN;
}

function distanceToGarden(
  point,
  boundary,
) {
  if (!point || !boundary.length) {
    return Number.NaN;
  }

  return Math.min(
    ...boundary.map(
      (boundaryPoint) =>
        distanceMeters(
          point,
          boundaryPoint,
        ),
    ),
  );
}

function pointAltitude(point) {
  return Number.isFinite(
    point?.altitude,
  )
    ? point.altitude
    : Number.NaN;
}

function altitudeDifference(
  fromPoint,
  toPoint,
) {
  const fromAltitude =
    pointAltitude(fromPoint);

  const toAltitude =
    pointAltitude(toPoint);

  return Number.isFinite(
    fromAltitude,
  ) &&
    Number.isFinite(toAltitude)
    ? toAltitude - fromAltitude
    : Number.NaN;
}

function toggleBoundaryTracking() {
  if (
    appState.trackingWatchId !== null
  ) {
    stopBoundaryTracking();
    return;
  }

  if (!requireGps()) return;

  const minDistance =
    gpsSettings.boundaryMinDistanceMeters;

  appState.boundaryRejectedPoints = 0;

  els.boundaryTrackButton.textContent =
    "Stop boundary tracking";

  els.boundaryTrackButton.classList.add(
    "danger",
  );

  els.boundaryStatus.textContent =
    `Waiting for GPS fix with accuracy better than ${gpsSettings.maxAccuracyMeters} m...`;

  appState.trackingWatchId =
    navigator.geolocation.watchPosition(
      (position) => {
        const point =
          makePoint(position);

        const last =
          appState.lastBoundaryPoint;

        if (!hasGoodAccuracy(point)) {
          appState.boundaryRejectedPoints +=
            1;

          els.boundaryStatus.textContent =
            `GPS weak: ${accuracyText(
              point,
            )}. Waiting for ${gpsSettings.maxAccuracyMeters} m or better. Rejected ${appState.boundaryRejectedPoints}.`;

          return;
        }

        if (
          last &&
          isLikelyGpsJump(
            last,
            point,
          )
        ) {
          appState.boundaryRejectedPoints +=
            1;

          els.boundaryStatus.textContent =
            `GPS jump ignored. ${pointsSummary()}`;

          return;
        }

        if (
          last &&
          distanceMeters(last, point) <
            minDistance
        ) {
          els.boundaryStatus.textContent =
            `Tracking active. ${pointsSummary()} ${accuracyText(
              point,
            )}. Move at least ${minDistance} m to save next point.`;

          return;
        }

        appState.lastBoundaryPoint =
          point;

        appState.boundaryPoints.push(
          point,
        );

        renderBoundary();
      },

      () => {
        stopBoundaryTracking();

        alert(
          "Could not read GPS. Check location permission and try again.",
        );
      },

      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 15000,
      },
    );
}

function stopBoundaryTracking() {
  if (
    appState.trackingWatchId !== null &&
    navigator.geolocation
  ) {
    navigator.geolocation.clearWatch(
      appState.trackingWatchId,
    );
  }

  appState.trackingWatchId = null;
  appState.lastBoundaryPoint = null;

  if (els.boundaryTrackButton) {
    els.boundaryTrackButton.textContent =
      "Start boundary tracking";

    els.boundaryTrackButton.classList.remove(
      "danger",
    );
  }

  if (els.boundaryStatus) {
    els.boundaryStatus.textContent =
      appState.boundaryPoints.length
        ? `Boundary saved: ${appState.boundaryPoints.length} GPS points. Rejected weak/jump readings: ${appState.boundaryRejectedPoints}.`
        : "Boundary not started";
  }
}

function renderBoundary() {
  const points =
    appState.boundaryPoints;

  els.boundaryStatus.textContent =
    appState.trackingWatchId !== null
      ? `Tracking active: ${pointsSummary()}`
      : points.length
        ? `Boundary saved: ${points.length} GPS points. Rejected weak/jump readings: ${appState.boundaryRejectedPoints}.`
        : "Boundary not started";

  els.boundaryPreview.innerHTML =
    drawBoundaryPreview(points);
}

function pointsSummary() {
  return `${appState.boundaryPoints.length} points saved, ${appState.boundaryRejectedPoints} rejected.`;
}

function drawBoundaryPreview(points) {
  const grid = `
    <rect
      width="320"
      height="220"
      fill="#f6faf6"
    />

    <path
      d="M0 44H320M0 88H320M0 132H320M0 176H320M64 0V220M128 0V220M192 0V220M256 0V220"
      stroke="#dce7df"
      stroke-width="1"
    />
  `;

  if (points.length < 2) {
    return `
      ${grid}

      <text
        x="160"
        y="112"
        text-anchor="middle"
        fill="#647269"
        font-size="13"
      >
        Boundary preview
      </text>
    `;
  }

  const projectedMeters = points.map(
    (point) =>
      projectPointToMeters(
        point,
        points[0],
      ),
  );

  const xValues =
    projectedMeters.map(
      (point) => point.x,
    );

  const yValues =
    projectedMeters.map(
      (point) => point.y,
    );

  const minX = Math.min(...xValues);
  const maxX = Math.max(...xValues);
  const minY = Math.min(...yValues);
  const maxY = Math.max(...yValues);

  const width = maxX - minX || 1;
  const height = maxY - minY || 1;

  const padding = 28;

  const drawableWidth =
    320 - padding * 2;

  const drawableHeight =
    220 - padding * 2;

  const scale = Math.min(
    drawableWidth / width,
    drawableHeight / height,
  );

  const offsetX =
    padding +
    (drawableWidth -
      width * scale) /
      2;

  const offsetY =
    padding +
    (drawableHeight -
      height * scale) /
      2;

  const projected =
    projectedMeters.map((point) => ({
      x:
        offsetX +
        (point.x - minX) * scale,

      y:
        220 -
        (offsetY +
          (point.y - minY) *
            scale),
    }));

  const pointList = projected
    .map(
      (point) =>
        `${point.x.toFixed(
          1,
        )},${point.y.toFixed(1)}`,
    )
    .join(" ");

  const first = projected[0];

  const last =
    projected[
      projected.length - 1
    ];

  const shape =
    points.length > 2
      ? `
        <polygon
          points="${pointList}"
          fill="#157347"
          fill-opacity="0.16"
          stroke="#157347"
          stroke-width="4"
          stroke-linejoin="round"
        />
      `
      : `
        <polyline
          points="${pointList}"
          fill="none"
          stroke="#157347"
          stroke-width="4"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      `;

  return `
    ${grid}

    ${shape}

    <circle
      cx="${first.x.toFixed(1)}"
      cy="${first.y.toFixed(1)}"
      r="5"
      fill="#246f9d"
    />

    <circle
      cx="${last.x.toFixed(1)}"
      cy="${last.y.toFixed(1)}"
      r="5"
      fill="#c98922"
    />

    <text
      x="16"
      y="26"
      fill="#0f5534"
      font-size="13"
      font-weight="700"
    >
      ${points.length} points
    </text>

    <text
      x="16"
      y="204"
      fill="#647269"
      font-size="11"
    >
      Blue=start Yellow=last point
    </text>
  `;
}

function renderGpsPointList() {
  els.gpsPointList.innerHTML =
    gpsPointTypes
      .map((item) => {
        const saved =
          appState.gpsPoints[item.id];

        const isCapturing =
          appState.capturingPointId ===
          item.id;

        const needsPhoto =
          inlinePhotoPointIds.has(
            item.id,
          );

        const photos =
          appState.photos[item.id] ||
          [];

        return `
          <div class="capture-item">
            <div class="capture-row">
              <div class="capture-label">
                <strong>
                  ${escapeHtml(
                    item.label,
                  )}
                </strong>

                <span class="${
                  saved
                    ? "point-saved"
                    : ""
                }">
                  ${
                    isCapturing
                      ? `Capturing good GPS readings ${appState.captureSampleCount}/${gpsSettings.keyPointSampleCount}...`
                      : saved
                        ? escapeHtml(
                            formatPoint(
                              saved,
                            ),
                          )
                        : "Not captured"
                  }
                </span>
              </div>

              <button
                class="primary-button"
                type="button"
                data-capture-point="${
                  item.id
                }"
                ${
                  appState.capturingPointId
                    ? "disabled"
                    : ""
                }
              >
                ${
                  isCapturing
                    ? "Capturing..."
                    : saved
                      ? "Update"
                      : "Capture"
                }
              </button>
            </div>

            ${
              needsPhoto
                ? `
                  <div class="inline-photo">
                    <label>
                      Photo for
                      ${escapeHtml(
                        item.label.toLowerCase(),
                      )}

                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        multiple
                        data-inline-photo-type="${
                          item.id
                        }"
                      />
                    </label>

                    <span>
                      ${
                        photos.length
                          ? `${photos.length} photo(s) selected`
                          : "No photo selected"
                      }
                    </span>

                    <div class="photo-preview">
                      ${photos
                        .map(
                          (src) => `
                        <img
                          src="${src}"
                          alt="${escapeHtml(
                            item.label,
                          )}"
                        />
                      `,
                        )
                        .join("")}
                    </div>
                  </div>
                `
                : ""
            }
          </div>
        `;
      })
      .join("");
}

function captureGpsPoint(id) {
  if (!requireGps()) return;

  appState.capturingPointId = id;
  appState.captureSampleCount = 0;

  renderGpsPointList();

  collectGpsSamples((count) => {
    appState.captureSampleCount =
      count;

    renderGpsPointList();
  })
    .then((point) => {
      appState.gpsPoints[id] =
        point;
    })
    .catch((error) => {
      alert(error.message);
    })
    .finally(() => {
      appState.capturingPointId =
        null;

      appState.captureSampleCount =
        0;

      renderGpsPointList();
    });
}

function formatPoint(point) {
  const accuracy =
    Number.isFinite(point.accuracy)
      ? ` +/-${Math.round(
          point.accuracy,
        )} m`
      : "";

  const samples = point.sampleCount
    ? `, ${point.sampleCount} samples`
    : "";

  return `${point.latitude.toFixed(
    6,
  )}, ${point.longitude.toFixed(
    6,
  )}${accuracy}${samples}`;
}

function collectGpsSamples(onProgress) {
  return new Promise(
    (resolve, reject) => {
      const samples = [];
      let rejected = 0;
      let watchId = null;
      let finished = false;

      function cleanup() {
        if (watchId !== null) {
          navigator.geolocation.clearWatch(
            watchId,
          );
          watchId = null;
        }

        window.clearTimeout(timeoutId);
      }

      function finishWithError(error) {
        if (finished) return;

        finished = true;
        cleanup();
        reject(error);
      }

      function finishWithPoint(point) {
        if (finished) return;

        finished = true;
        cleanup();
        resolve(point);
      }

      const timeoutId =
        window.setTimeout(() => {
          finishWithError(
            new Error(
              `Could not get ${gpsSettings.keyPointSampleCount} good readings. Try standing still in an open area. Accepted ${samples.length}, rejected ${rejected}.`,
            ),
          );
        }, gpsSettings.keyPointTimeoutMs);

      watchId =
        navigator.geolocation.watchPosition(
          (position) => {
            if (finished) return;

            const point =
              makePoint(position);

            if (
              !hasGoodAccuracy(point)
            ) {
              rejected += 1;
              return;
            }

            samples.push(point);

            onProgress(samples.length);

            if (
              samples.length >=
              gpsSettings
                .keyPointSampleCount
            ) {
              finishWithPoint(
                averagePoints(samples),
              );
            }
          },

          () => {
            finishWithError(
              new Error(
                "Could not capture GPS point. Check location permission and try again.",
              ),
            );
          },

          {
            enableHighAccuracy: true,
            maximumAge: 0,
            timeout: 15000,
          },
        );
    },
  );
}

function renderPhotoList() {
  els.photoList.innerHTML =
    photoTypes
      .map((item) => {
        const photos =
          appState.photos[item.id] ||
          [];

        return `
          <div class="photo-item">
            <strong>
              ${escapeHtml(item.label)}
            </strong>

            <span>
              ${
                photos.length
                  ? `${photos.length} photo(s) selected`
                  : "No photo selected"
              }
            </span>

            <input
              type="file"
              accept="image/*"
              capture="environment"
              multiple
              data-photo-type="${
                item.id
              }"
            />

            <div class="photo-preview">
              ${photos
                .map(
                  (src) => `
                <img
                  src="${src}"
                  alt="${escapeHtml(
                    item.label,
                  )}"
                />
              `,
                )
                .join("")}
            </div>
          </div>
        `;
      })
      .join("");
}

function loadPhotos(type, files) {
  const selected = [...files].slice(
    0,
    2,
  );

  if (!selected.length) return;

  Promise.all(
    selected.map(compressImageFile),
  )
    .then((images) => {
      appState.photos[type] =
        images;

      renderGpsPointList();
      renderPhotoList();
    })
    .catch((error) => {
      console.error(
        "Photo loading failed:",
        error,
      );

      alert(
        "The photo could not be loaded. Try another image or take a smaller photo.",
      );
    });
}

function readFileAsDataUrl(file) {
  return new Promise(
    (resolve, reject) => {
      const reader =
        new FileReader();

      reader.onload = () =>
        resolve(reader.result);

      reader.onerror = () =>
        reject(
          new Error(
            "The selected file could not be read.",
          ),
        );

      reader.readAsDataURL(file);
    },
  );
}

function compressImageFile(file) {
  if (
    !file.type.startsWith("image/")
  ) {
    return readFileAsDataUrl(file);
  }

  return new Promise(
    (resolve, reject) => {
      const reader =
        new FileReader();

      reader.onload = () => {
        const image = new Image();

        image.onload = () => {
          try {
            const maxSize = 900;

            const scale = Math.min(
              1,
              maxSize /
                Math.max(
                  image.width,
                  image.height,
                ),
            );

            const width = Math.max(
              1,
              Math.round(
                image.width * scale,
              ),
            );

            const height = Math.max(
              1,
              Math.round(
                image.height * scale,
              ),
            );

            const canvas =
              document.createElement(
                "canvas",
              );

            canvas.width = width;
            canvas.height = height;

            const context =
              canvas.getContext("2d");

            if (!context) {
              reject(
                new Error(
                  "Image compression is not supported by this browser.",
                ),
              );
              return;
            }

            context.drawImage(
              image,
              0,
              0,
              width,
              height,
            );

            resolve(
              canvas.toDataURL(
                "image/jpeg",
                0.68,
              ),
            );
          } catch (error) {
            reject(error);
          }
        };

        image.onerror = () =>
          reject(
            new Error(
              "The selected image could not be opened.",
            ),
          );

        image.src = reader.result;
      };

      reader.onerror = () =>
        reject(
          new Error(
            "The selected image could not be read.",
          ),
        );

      reader.readAsDataURL(file);
    },
  );
}

function renderReview() {
  const photoCount =
    Object.values(
      appState.photos,
    ).reduce(
      (sum, items) =>
        sum + items.length,
      0,
    );

  const gpsCount =
    Object.keys(
      appState.gpsPoints,
    ).length;

  els.reviewSummary.innerHTML = [
    reviewRow(
      "Client",
      els.clientName.value ||
        "Not added",
    ),

    reviewRow(
      "Phone",
      els.clientPhone.value ||
        "Not added",
    ),

    reviewRow(
      "Location",
      els.farmLocation.value ||
        "Not added",
    ),

    reviewRow(
      "Crop",
      els.mainCrop.value ||
        "Not added",
    ),

    reviewRow(
      "Crop category",
      getCropCategoryLabel(
        els.cropCategory.value,
      ),
    ),

    reviewRow(
      "Irrigation method",
      getIrrigationMethodLabel(
        els.irrigationMethod.value,
      ),
    ),

    reviewRow(
      "Crop spacing",
      `${
        els.rowSpacing.value ||
        "Rows not added"
      } / ${
        els.plantSpacing.value ||
        "plants not added"
      }`,
    ),

    reviewRow(
      "Boundary",
      `${appState.boundaryPoints.length} GPS points, ${appState.boundaryRejectedPoints} rejected`,
    ),

    reviewRow(
      "Key points",
      `${gpsCount} of ${gpsPointTypes.length} captured`,
    ),

    reviewRow(
      "Photos",
      `${photoCount} photo(s) added`,
    ),

    reviewRow(
      "Notes",
      els.generalNotes.value.trim()
        ? "Added"
        : "Not added",
    ),
  ].join("");
}

function reviewRow(label, value) {
  return `
    <div class="review-row">
      <strong>
        ${escapeHtml(label)}
      </strong>

      <span>
        ${escapeHtml(value)}
      </span>
    </div>
  `;
}

function saveSurvey(event) {
  event.preventDefault();

  setMessage(
    els.saveMessage,
    "Saving survey...",
  );

  els.saveSurveyButton.disabled = true;

  if (!appState.currentUser) {
    setMessage(
      els.saveMessage,
      "Your session has expired. Please log in again before saving.",
      "error",
    );

    els.saveSurveyButton.disabled =
      false;

    showView("authView");

    return;
  }

  const survey = {
    id: makeId(),

    createdAt:
      new Date().toISOString(),

    createdBy:
      appState.currentUser.id,

    client: {
      name:
        els.clientName.value.trim(),

      phone:
        els.clientPhone.value.trim(),

      location:
        els.farmLocation.value.trim(),

      crop:
        els.mainCrop.value.trim(),

      cropCategory:
        els.cropCategory.value,

      irrigationMethod:
        els.irrigationMethod.value,

      rowSpacing:
        els.rowSpacing.value.trim(),

      plantSpacing:
        els.plantSpacing.value.trim(),

      gardenSize:
        els.gardenSize.value.trim(),
    },

    boundary:
      appState.boundaryPoints,

    gpsPoints:
      appState.gpsPoints,

    photos:
      appState.photos,

    notes: {
      general:
        els.generalNotes.value.trim(),

      staff:
        els.staffNotes.value.trim(),
    },
  };

  survey.calculations =
    calculateSurveyResults(survey);

  survey.design =
    generateIrrigationDesign(
      survey,
      survey.calculations,
    );

  if (
    !survey.client.name ||
    !survey.client.phone ||
    !survey.client.location
  ) {
    setMessage(
      els.saveMessage,
      "Farmer name, phone number, and farm location are required.",
      "error",
    );

    els.saveSurveyButton.disabled =
      false;

    appState.currentStep = 0;

    updateStep();
    validateClientInfo();

    return;
  }

  try {
    const surveys = getSurveys();

    const nextSurveys = [
      survey,
      ...surveys,
    ];

    saveSurveys(nextSurveys);

    setMessage(
      els.saveMessage,
      `Survey saved on this device (${estimateStorageSize(
        survey,
      )} KB).`,
      "success",
    );

    renderDashboard();

    setTimeout(() => {
      els.saveSurveyButton.disabled =
        false;

      showView("dashboardView");
    }, 700);
  } catch (error) {
    console.error(
      "Survey saving failed:",
      error,
    );

    els.saveSurveyButton.disabled =
      false;

    setMessage(
      els.saveMessage,
      "Could not save. Remove some photos and try again.",
      "error",
    );
  }
}

function addRequiredEventListeners() {
  const requiredElements = [
    "showLogin",
    "showSignup",
    "authForm",
    "logoutButton",
    "newSurveyButton",
    "surveyList",
    "backFromDetail",
    "redoSurveyButton",
    "downloadPdfButton",
    "requestQuoteButton",
    "backToDashboard",
    "prevStep",
    "nextStep",
    "boundaryTrackButton",
    "surveyForm",
    "gpsPointList",
    "photoList",
  ];

  const missingElements =
    requiredElements.filter(
      (key) => !els[key],
    );

  if (missingElements.length) {
    console.error(
      `The following required HTML elements are missing: ${missingElements.join(
        ", ",
      )}`,
    );

    return false;
  }

  els.showLogin.addEventListener(
    "click",
    () => setAuthMode("login"),
  );

  els.showSignup.addEventListener(
    "click",
    () => setAuthMode("signup"),
  );

  els.authForm.addEventListener(
    "submit",
    handleAuth,
  );

  els.logoutButton.addEventListener(
    "click",
    logout,
  );

  els.newSurveyButton.addEventListener(
    "click",
    startNewSurvey,
  );

  els.surveyList.addEventListener(
    "click",
    (event) => {
      const button =
        event.target.closest(
          "[data-view-survey]",
        );

      if (button) {
        viewSurvey(
          button.dataset.viewSurvey,
        );
      }
    },
  );

  els.backFromDetail.addEventListener(
    "click",
    () => {
      appState.selectedSurveyId =
        null;

      renderDashboard();

      showView("dashboardView");
    },
  );

  els.redoSurveyButton.addEventListener(
    "click",
    redoSelectedSurvey,
  );

  els.downloadPdfButton.addEventListener(
    "click",
    printSelectedSurveyReport,
  );

  els.requestQuoteButton.addEventListener(
    "click",
    requestSelectedSurveyQuotation,
  );

  els.backToDashboard.addEventListener(
    "click",
    () => {
      stopBoundaryTracking();
      renderDashboard();
      showView("dashboardView");
    },
  );

  els.prevStep.addEventListener(
    "click",
    prevStep,
  );

  els.nextStep.addEventListener(
    "click",
    nextStep,
  );

  els.boundaryTrackButton.addEventListener(
    "click",
    toggleBoundaryTracking,
  );

  els.surveyForm.addEventListener(
    "submit",
    saveSurvey,
  );

  els.gpsPointList.addEventListener(
    "click",
    (event) => {
      const button =
        event.target.closest(
          "[data-capture-point]",
        );

      if (button) {
        captureGpsPoint(
          button.dataset.capturePoint,
        );
      }
    },
  );

  els.gpsPointList.addEventListener(
    "change",
    (event) => {
      const input =
        event.target.closest(
          "[data-inline-photo-type]",
        );

      if (input) {
        loadPhotos(
          input.dataset.inlinePhotoType,
          input.files,
        );
      }
    },
  );

  els.photoList.addEventListener(
    "change",
    (event) => {
      const input =
        event.target.closest(
          "[data-photo-type]",
        );

      if (input) {
        loadPhotos(
          input.dataset.photoType,
          input.files,
        );
      }
    },
  );

  return true;
}

if (addRequiredEventListeners()) {
  renderGpsPointList();
  renderPhotoList();
  updateStep();
  restoreSession();
}
/*
 * Register the Frasa service worker so the application can
 * load its interface while offline.
 */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      const registration =
        await navigator.serviceWorker.register(
          "./service-worker.js",
        );

      console.log(
        "Frasa offline service registered:",
        registration.scope,
      );
    } catch (error) {
      console.error(
        "Frasa offline service could not be registered:",
        error,
      );
    }
  });
}
/*
 * Frasa browser installation
 *
 * On supported Android and desktop browsers, this displays
 * the browser's native application installation prompt.
 *
 * On iPhone and unsupported browsers, it explains how to
 * add the application to the home screen manually.
 */

let deferredInstallPrompt = null;

const installAppButton =
  document.querySelector("#installAppButton");

function isRunningAsInstalledApp() {
  return (
    window.matchMedia(
      "(display-mode: standalone)",
    ).matches ||
    window.navigator.standalone === true
  );
}

function isIosDevice() {
  return /iphone|ipad|ipod/i.test(
    window.navigator.userAgent,
  );
}

function showInstallAppButton() {
  if (
    !installAppButton ||
    isRunningAsInstalledApp()
  ) {
    return;
  }

  installAppButton.classList.remove(
    "hidden",
  );

  installAppButton.textContent =
    isIosDevice()
      ? "Add to Home"
      : "Install App";
}

function hideInstallAppButton() {
  installAppButton?.classList.add(
    "hidden",
  );
}

/*
 * Chromium browsers fire this event when the PWA meets
 * the installation requirements.
 */
window.addEventListener(
  "beforeinstallprompt",
  (event) => {
    event.preventDefault();

    deferredInstallPrompt = event;

    showInstallAppButton();
  },
);

installAppButton?.addEventListener(
  "click",
  async () => {
    /*
     * Use the native browser installation window when it
     * is available.
     */
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();

      try {
        const choice =
          await deferredInstallPrompt.userChoice;

        if (choice.outcome === "accepted") {
          hideInstallAppButton();
        }
      } catch (error) {
        console.error(
          "Installation prompt failed:",
          error,
        );
      }

      deferredInstallPrompt = null;
      return;
    }

    /*
     * iPhone and iPad do not provide the same automatic
     * installation prompt.
     */
    if (isIosDevice()) {
      alert(
        "To install Frasa Survey: tap the browser Share button, then choose Add to Home Screen.",
      );
      return;
    }

    /*
     * Fallback for browsers that allow installation through
     * their menu but do not provide beforeinstallprompt.
     */
    alert(
      "Open your browser menu and choose Install app or Add to Home screen.",
    );
  },
);

/*
 * Hide the installation button after successful installation.
 */
window.addEventListener(
  "appinstalled",
  () => {
    deferredInstallPrompt = null;

    hideInstallAppButton();

    console.log(
      "Frasa Survey was installed successfully.",
    );
  },
);

/*
 * Show a fallback installation button when the browser does
 * not fire beforeinstallprompt.
 */
window.addEventListener(
  "load",
  () => {
    if (isRunningAsInstalledApp()) {
      hideInstallAppButton();
      return;
    }

    window.setTimeout(() => {
      if (!deferredInstallPrompt) {
        showInstallAppButton();
      }
    }, 1800);
  },
);
