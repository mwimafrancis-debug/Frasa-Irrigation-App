"use strict";

/* =========================================================
   FRASA IRRIGATION APP
   Matches the current HTML and CSS structure
   ========================================================= */

const CONFIG = {
  storageKeys: {
    db: "FRASA_DB",
    session: "FRASA_SESSION",
  },
  staff: [
    { id: "admin", password: "frasa123", name: "FRASA Administrator" },
  ],
};

let db = loadDB();
let session = loadSession();
let installPrompt = null;

const $ = (id) => document.getElementById(id);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

/* =========================================================
   DATABASE
   ========================================================= */

function loadDB() {
  try {
    const raw = localStorage.getItem(CONFIG.storageKeys.db);
    if (!raw) {
      return { customers: [], requests: [], surveys: [] };
    }

    const parsed = JSON.parse(raw);

    return {
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      requests: Array.isArray(parsed.requests) ? parsed.requests : [],
      surveys: Array.isArray(parsed.surveys) ? parsed.surveys : [],
    };
  } catch (error) {
    console.error("DB load failed:", error);
    return { customers: [], requests: [], surveys: [] };
  }
}

function saveDB() {
  try {
    localStorage.setItem(CONFIG.storageKeys.db, JSON.stringify(db));
  } catch (error) {
    console.error("DB save failed:", error);
    toast("Storage is full. Remove older data.", "error");
  }
}

/* =========================================================
   SESSION
   ========================================================= */

function loadSession() {
  try {
    const raw = localStorage.getItem(CONFIG.storageKeys.session);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(nextSession) {
  session = nextSession;

  if (nextSession) {
    localStorage.setItem(
      CONFIG.storageKeys.session,
      JSON.stringify(nextSession)
    );
  } else {
    localStorage.removeItem(CONFIG.storageKeys.session);
  }

  updateHeader();
}

function logout() {
  saveSession(null);
  toast("You have been logged out.", "success");
  showView("homeView");
}

/* =========================================================
   VIEW MANAGEMENT
   ========================================================= */

function showView(viewId) {
  $$(".view").forEach((view) => {
    view.classList.remove("active");
    view.hidden = true;
  });

  const target = $(viewId);

  if (!target) {
    console.warn(`View not found: ${viewId}`);
    return;
  }

  target.hidden = false;
  target.classList.add("active");

  updateHeader();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateHeader() {
  const authed =
    session?.role === "customer" || session?.role === "staff";

  const logoutBtn = $("logoutButton");
  const installBtn = $("installAppButton");

  if (logoutBtn) logoutBtn.classList.toggle("hidden", !authed);
  if (installBtn) installBtn.classList.toggle("hidden", !installPrompt);
}

/* =========================================================
   INITIALIZATION
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  setupApp();
});

function setupApp() {
  setupNavigation();
  setupCustomerAuth();
  setupStaffAuth();
  setupServiceRequest();
  setupDashboards();
  setupInstallPrompt();
  setupOnlineStatus();

  if (session?.role === "customer") {
    renderCustomerDashboard();
    showView("customerDashboardView");
  } else if (session?.role === "staff") {
    renderStaffDashboard();
    showView("staffDashboardView");
  } else {
    showView("homeView");
  }

  updateHeader();
}

/* =========================================================
   NAVIGATION
   ========================================================= */

function setupNavigation() {
  $("brandButton")?.addEventListener("click", () => {
    if (session?.role === "customer") {
      renderCustomerDashboard();
      showView("customerDashboardView");
      return;
    }

    if (session?.role === "staff") {
      renderStaffDashboard();
      showView("staffDashboardView");
      return;
    }

    showView("homeView");
  });

  $("heroRequestButton")?.addEventListener("click", () => {
    resetServiceRequestForm();
    showView("serviceRequestView");
  });

  $("heroLoginButton")?.addEventListener("click", () => {
    resetCustomerAuth("login");
    showView("customerAuthView");
  });

  $("homeCreateAccountButton")?.addEventListener("click", () => {
    resetCustomerAuth("signup");
    showView("customerAuthView");
  });

  $("backFromRequest")?.addEventListener("click", () => {
    showView("homeView");
  });

  $("successHomeButton")?.addEventListener("click", () => {
    showView("homeView");
  });

  $("successLoginButton")?.addEventListener("click", () => {
    resetCustomerAuth("login");
    showView("customerAuthView");
  });

  $("backFromCustomerAuth")?.addEventListener("click", () => {
    showView("homeView");
  });

  $("backFromStaffLogin")?.addEventListener("click", () => {
    showView("homeView");
  });

  $("customerNewRequestButton")?.addEventListener("click", () => {
    resetServiceRequestForm();
    showView("serviceRequestView");
  });

  $("backFromCustomerRequestDetail")?.addEventListener("click", () => {
    renderCustomerDashboard();
    showView("customerDashboardView");
  });

  $("backFromStaffRequestDetail")?.addEventListener("click", () => {
    renderStaffDashboard();
    showView("staffDashboardView");
  });

  $("footerHomeButton")?.addEventListener("click", () => {
    showView("homeView");
  });

  $("footerRequestButton")?.addEventListener("click", () => {
    resetServiceRequestForm();
    showView("serviceRequestView");
  });

  $("footerCustomerButton")?.addEventListener("click", () => {
    if (session?.role === "customer") {
      renderCustomerDashboard();
      showView("customerDashboardView");
    } else {
      resetCustomerAuth("login");
      showView("customerAuthView");
    }
  });

  $("footerStaffButton")?.addEventListener("click", () => {
    if (session?.role === "staff") {
      renderStaffDashboard();
      showView("staffDashboardView");
    } else {
      showView("staffLoginView");
    }
  });

  $("logoutButton")?.addEventListener("click", logout);
  $("installAppButton")?.addEventListener("click", installApp);
}

/* =========================================================
   CUSTOMER AUTH
   ========================================================= */

function setupCustomerAuth() {
  $("customerLoginTab")?.addEventListener("click", () => {
    setAuthMode("login");
  });

  $("customerSignupTab")?.addEventListener("click", () => {
    setAuthMode("signup");
  });

  $("customerAuthForm")?.addEventListener("submit", handleCustomerAuth);
}

function resetCustomerAuth(mode) {
  setAuthMode(mode);
  $("customerAuthForm")?.reset();
  clearMessage("customerAuthMessage");
}

function setAuthMode(mode) {
  const isSignup = mode === "signup";

  $("customerLoginTab")?.classList.toggle("active", !isSignup);
  $("customerSignupTab")?.classList.toggle("active", isSignup);

  $("customerNameField")?.classList.toggle("hidden", !isSignup);
  $("customerConfirmPasswordField")?.classList.toggle("hidden", !isSignup);

  const submitBtn = $("customerAuthSubmit");
  if (submitBtn) {
    submitBtn.textContent = isSignup ? "Create account" : "Log in";
  }
}

function handleCustomerAuth(event) {
  event.preventDefault();

  const loginId = $("customerLoginId")?.value.trim() || "";
  const password = $("customerPassword")?.value || "";
  const message = $("customerAuthMessage");

  if (!loginId || !password) {
    showMessage(message, "Please enter your login ID and password.", "error");
    return;
  }

  const isSignup = $("customerNameField")?.classList.contains("hidden") === false;

  if (isSignup) {
    const name = $("customerName")?.value.trim() || "";
    const confirmPassword = $("customerConfirmPassword")?.value || "";

    if (!name) {
      showMessage(message, "Please enter your full name.", "error");
      return;
    }

    if (password.length < 6) {
      showMessage(message, "Password must contain at least 6 characters.", "error");
      return;
    }

    if (password !== confirmPassword) {
      showMessage(message, "Passwords do not match.", "error");
      return;
    }

    const existingCustomer = db.customers.find(
      (customer) =>
        customer.loginId.toLowerCase() === loginId.toLowerCase()
    );

    if (existingCustomer) {
      showMessage(message, "That login ID is already registered.", "error");
      return;
    }

    const customer = {
      id: createId("CUS"),
      name,
      loginId,
      password,
      createdAt: new Date().toISOString(),
    };

    db.customers.push(customer);
    saveDB();

    saveSession({
      role: "customer",
      userId: customer.id,
      name: customer.name,
      loginId: customer.loginId,
    });

    $("customerAuthForm")?.reset();
    toast("Customer account created successfully.", "success");

    renderCustomerDashboard();
    showView("customerDashboardView");
    return;
  }

  const customer = db.customers.find(
    (item) =>
      item.loginId.toLowerCase() === loginId.toLowerCase() &&
      item.password === password
  );

  if (!customer) {
    showMessage(message, "Invalid login ID or password.", "error");
    return;
  }

  saveSession({
    role: "customer",
    userId: customer.id,
    name: customer.name,
    loginId: customer.loginId,
  });

  $("customerAuthForm")?.reset();
  toast("Signed in successfully.", "success");

  renderCustomerDashboard();
  showView("customerDashboardView");
}

/* =========================================================
   STAFF LOGIN
   ========================================================= */

function setupStaffAuth() {
  $("staffLoginForm")?.addEventListener("submit", (event) => {
    event.preventDefault();

    const staffId = $("staffId")?.value.trim() || "";
    const staffPassword = $("staffPassword")?.value || "";
    const message = $("staffLoginMessage");

    const match = CONFIG.staff.find(
      (account) => account.id === staffId && account.password === staffPassword
    );

    if (!match) {
      showMessage(message, "Invalid staff credentials.", "error");
      return;
    }

    saveSession({
      role: "staff",
      userId: match.id,
      name: match.name,
      loginId: match.id,
    });

    $("staffLoginForm")?.reset();
    clearMessage("staffLoginMessage");
    toast("Staff login successful.", "success");

    renderStaffDashboard();
    showView("staffDashboardView");
  });
}

/* =========================================================
   SERVICE REQUEST
   ========================================================= */

function setupServiceRequest() {
  $("serviceRequestForm")?.addEventListener("submit", handleServiceRequest);

  $("captureRequestLocation")?.addEventListener("click", () => {
    captureLocation("request", $("requestLocationStatus"));
  });
}

function resetServiceRequestForm() {
  const form = $("serviceRequestForm");
  if (!form) return;

  form.reset();

  clearMessage("serviceRequestMessage");

  if (session?.role === "customer") {
    const customer = db.customers.find((item) => item.id === session.userId);
    if (customer) {
      $("requestName").value = customer.name || "";
    }
  }

  $("requestLatitude").value = "";
  $("requestLongitude").value = "";

  const statusEl = $("requestLocationStatus");
  if (statusEl) {
    statusEl.textContent = "Location not captured yet.";
    statusEl.className = "message";
  }
}

function handleServiceRequest(event) {
  event.preventDefault();

  const form = event.currentTarget;
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }

  const request = {
    id: createId("REQ"),
    number: createRequestNumber(),
    customerId: session?.role === "customer" ? session.userId : null,
    name: $("requestName").value.trim(),
    phone: $("requestPhone").value.trim(),
    email: $("requestEmail").value.trim(),
    location: $("requestLocation").value.trim(),
    latitude: $("requestLatitude").value.trim() || null,
    longitude: $("requestLongitude").value.trim() || null,
    service: $("requestService").value,
    farmSize: $("requestFarmSize").value.trim(),
    crop: $("requestCrop").value.trim(),
    existingSystem: $("requestExistingSystem").value,
    description: $("requestDescription").value.trim(),
    status: "NEW",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.requests.unshift(request);
  saveDB();

  $("successRequestNumber").textContent = request.number;
  $("successRequestSummary").innerHTML = `
    <p><strong>Service:</strong> ${escapeHtml(request.service || "Not specified")}</p>
    <p><strong>Farm:</strong> ${escapeHtml(request.location || "Not specified")}</p>
    <p><strong>Status:</strong> New request received</p>
  `;

  form.reset();
  toast("Your irrigation request has been submitted.", "success");
  showView("requestSuccessView");
}

/* =========================================================
   CUSTOMER DASHBOARD
   ========================================================= */

function setupDashboards() {
  $("staffNewSurveyButton")?.addEventListener("click", () => {
    toast("Survey feature is not enabled in this build.", "info");
  });

  $("staffRequestFilter")?.addEventListener("change", renderStaffDashboard);
}

function renderCustomerDashboard() {
  if (session?.role !== "customer") return;

  const customerRequests = db.requests.filter(
    (request) => request.customerId === session.userId
  );

  const activeRequests = customerRequests.filter(
    (request) => !["COMPLETED", "CANCELLED"].includes(request.status)
  );

  const completedRequests = customerRequests.filter(
    (request) => request.status === "COMPLETED"
  );

  $("customerWelcome") && (
    $("customerWelcome").textContent = `Welcome, ${session.name}`
  );

  $("customerStatRequests") &&
    ($("customerStatRequests").textContent = customerRequests.length);

  $("customerStatActive") &&
    ($("customerStatActive").textContent = activeRequests.length);

  $("customerStatCompleted") &&
    ($("customerStatCompleted").textContent = completedRequests.length);

  $("customerRequestCount") &&
    ($("customerRequestCount").textContent = `${customerRequests.length} request${customerRequests.length === 1 ? "" : "s"}`);

  const list = $("customerRequestList");
  if (!list) return;

  if (!customerRequests.length) {
    list.innerHTML = `
      <div class="list-empty">
        <h3>No requests yet</h3>
        <p>Submit your first irrigation service request to begin.</p>
      </div>
    `;
    return;
  }

  list.innerHTML = customerRequests
    .map((request) => requestCardHTML(request))
    .join("");

  attachRequestCardListeners(list);
}

/* =========================================================
   STAFF DASHBOARD
   ========================================================= */

function renderStaffDashboard() {
  const filter = $("staffRequestFilter")?.value || "all";
  const requests = [...db.requests].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  const filtered =
    filter === "all"
      ? requests
      : requests.filter((request) => request.status === filter);

  const list = $("staffRequestList");
  if (list) {
    list.innerHTML = filtered.length
      ? filtered.map((request) => requestCardHTML(request)).join("")
      : `
        <div class="list-empty">
          <h3>No requests found</h3>
          <p>No work items match the selected filter.</p>
        </div>
      `;
  }

  attachRequestCardListeners(list);

  $("statRequests") && ($("statRequests").textContent = requests.length);
  $("statCustomers") && ($("statCustomers").textContent = db.customers.length);
  $("statSurveys") && ($("statSurveys").textContent = db.surveys.length);
}

function requestCardHTML(request) {
  return `
    <button
      type="button"
      class="request-item"
      data-request-id="${escapeAttribute(request.id)}"
    >
      <div class="list-item-top">
        <div>
          <p class="list-item-title">${escapeHtml(request.number)}</p>
          <p class="list-item-description">${escapeHtml(request.service || "Irrigation service")}</p>
        </div>

        <span class="status status-${escapeAttribute(request.status.toLowerCase())}">
          ${escapeHtml(formatStatus(request.status))}
        </span>
      </div>

      <div class="list-item-meta">
        <span>${escapeHtml(formatDate(request.createdAt))}</span>
        <span>${escapeHtml(request.location || "Location not provided")}</span>
      </div>
    </button>
  `;
}

function attachRequestCardListeners(container) {
  if (!container) return;

  container.querySelectorAll("[data-request-id]").forEach((button) => {
    button.addEventListener("click", () => {
      const request = db.requests.find(
        (item) => item.id === button.dataset.requestId
      );

      if (!request) return;

      if (session?.role === "staff") {
        renderStaffRequestDetail(request);
      } else {
        renderCustomerRequestDetail(request);
      }
    });
  });
}

function renderCustomerRequestDetail(request) {
  if (!request) return;

  $("customerRequestDetailTitle") &&
    ($("customerRequestDetailTitle").textContent = request.number);

  $("customerRequestDetailContent") &&
    ($("customerRequestDetailContent").innerHTML = requestDetailHTML(request, false));

  showView("customerRequestDetailView");
}

function renderStaffRequestDetail(request) {
  if (!request) return;

  $("staffRequestDetailTitle") &&
    ($("staffRequestDetailTitle").textContent = request.number);

  $("staffRequestDetailContent") &&
    ($("staffRequestDetailContent").innerHTML = requestDetailHTML(request, true));

  bindStaffActions();
  showView("staffRequestDetailView");
}

function requestDetailHTML(request, isStaff) {
  return `
    <div class="card">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Request summary</p>
          <h3>${escapeHtml(request.number)}</h3>
        </div>

        <span class="status status-${escapeAttribute(request.status.toLowerCase())}">
          ${escapeHtml(formatStatus(request.status))}
        </span>
      </div>

      <div class="form-stack">
        <div>
          <label>Service</label>
          <p>${escapeHtml(request.service || "Not specified")}</p>
        </div>

        <div>
          <label>Farm location</label>
          <p>${escapeHtml(request.location || "Not specified")}</p>
        </div>

        <div>
          <label>Phone</label>
          <p>${escapeHtml(request.phone || "Not specified")}</p>
        </div>

        <div>
          <label>Email</label>
          <p>${escapeHtml(request.email || "Not specified")}</p>
        </div>

        <div>
          <label>Farm size</label>
          <p>${escapeHtml(request.farmSize || "Not specified")}</p>
        </div>

        <div>
          <label>Crop</label>
          <p>${escapeHtml(request.crop || "Not specified")}</p>
        </div>

        <div>
          <label>Existing system</label>
          <p>${escapeHtml(request.existingSystem || "Not specified")}</p>
        </div>

        <div>
          <label>Created</label>
          <p>${escapeHtml(formatDate(request.createdAt))}</p>
        </div>
      </div>

      <h4>Request description</h4>
      <p>${escapeHtml(request.description || "No description provided.")}</p>

      ${
        request.latitude && request.longitude
          ? `<h4>Location coordinates</h4><p>${escapeHtml(request.latitude)}, ${escapeHtml(request.longitude)}</p>`
          : ""
      }

      ${
        isStaff
          ? `
            <div class="hero-actions">
              <button
                type="button"
                class="primary-button"
                data-action="review"
                data-request-id="${escapeAttribute(request.id)}"
              >
                Mark as reviewed
              </button>

              <button
                type="button"
                class="ghost-button"
                data-action="complete"
                data-request-id="${escapeAttribute(request.id)}"
              >
                Complete
              </button>
            </div>
          `
          : ""
      }
    </div>
  `;
}

function bindStaffActions() {
  const reviewButton = document.querySelector('[data-action="review"]');
  const completeButton = document.querySelector('[data-action="complete"]');

  reviewButton?.addEventListener("click", () => {
    const id = reviewButton.dataset.requestId;
    const request = db.requests.find((item) => item.id === id);

    if (!request) return;

    request.status = "REVIEWED";
    request.updatedAt = new Date().toISOString();

    saveDB();
    renderStaffDashboard();
    renderStaffRequestDetail(request);
    toast("Request marked as reviewed.", "success");
  });

  completeButton?.addEventListener("click", () => {
    const id = completeButton.dataset.requestId;
    const request = db.requests.find((item) => item.id === id);

    if (!request) return;

    request.status = "COMPLETED";
    request.updatedAt = new Date().toISOString();

    saveDB();
    renderStaffDashboard();
    renderStaffRequestDetail(request);
    toast("Request completed.", "success");
  });
}

/* =========================================================
   LOCATION CAPTURE
   ========================================================= */

function captureLocation(type, statusElement) {
  if (!navigator.geolocation) {
    showMessage(statusElement, "Geolocation is not available in this browser.", "error");
    return;
  }

  showMessage(statusElement, "Locating your farm...", "info");

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const latitude = position.coords.latitude.toFixed(6);
      const longitude = position.coords.longitude.toFixed(6);

      const latField = $(`${type}Latitude`);
      const lonField = $(`${type}Longitude`);

      if (latField) latField.value = latitude;
      if (lonField) lonField.value = longitude;

      if (statusElement) {
        statusElement.textContent = `Location captured: ${latitude}, ${longitude}`;
        statusElement.className = "message success";
      }
    },
    () => {
      if (statusElement) {
        statusElement.textContent =
          "Location capture failed. Please enter coordinates manually.";
        statusElement.className = "message error";
      }
    },
    {
      enableHighAccuracy: true,
      timeout: 15000,
    }
  );
}

/* =========================================================
   INSTALL PROMPT
   ========================================================= */

function setupInstallPrompt() {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    updateHeader();
  });

  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    updateHeader();
    toast("FRASA was installed successfully.", "success");
  });
}

function installApp() {
  if (!installPrompt) {
    toast("Use your browser menu to install this app.", "info");
    return;
  }

  installPrompt.prompt();

  installPrompt.userChoice.then((choice) => {
    if (choice.outcome === "accepted") {
      installPrompt = null;
      updateHeader();
      toast("Installation started.", "success");
    }
  });
}

/* =========================================================
   ONLINE STATUS
   ========================================================= */

function setupOnlineStatus() {
  const indicator = $("onlineStatus");

  function updateStatus() {
    const online = navigator.onLine;

    if (indicator) {
      indicator.textContent = online ? "Online" : "Offline mode";
      indicator.classList.toggle("offline", !online);
    }
  }

  updateStatus();

  window.addEventListener("online", updateStatus);
  window.addEventListener("offline", updateStatus);
}

/* =========================================================
   UTILITIES
   ========================================================= */

function createId(prefix = "ID") {
  const random = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36);
  return `${prefix}-${stamp}-${random}`;
}

function createRequestNumber() {
  const now = new Date();
  return `REQ-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function formatStatus(status) {
  switch (status) {
    case "NEW":
      return "New";
    case "REVIEWED":
      return "Reviewed";
    case "COMPLETED":
      return "Completed";
    case "CANCELLED":
      return "Cancelled";
    default:
      return status || "Unknown";
  }
}

function formatDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  }[char]));
}

function escapeAttribute(value) {
  return String(value ?? "").replace(/[\"&<>]/g, (char) => ({
    '"': "&quot;",
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
  }[char]));
}

function showMessage(element, message, type = "info") {
  if (!element) return;

  element.textContent = message;
  element.className = `message ${type}`;
}

function clearMessage(id) {
  const element = $(id);

  if (element) {
    element.textContent = "";
    element.className = "message";
  }
}

function toast(message, type = "success") {
  const toastEl = $("toast");
  if (!toastEl) {
    console.log(`[${type}] ${message}`);
    return;
  }

  toastEl.textContent = message;
  toastEl.className = `toast ${type}`;
  toastEl.classList.add("visible");

  clearTimeout(toast.timeoutId);
  toast.timeoutId = setTimeout(() => {
    toastEl.classList.remove("visible");
  }, 2600);
}

/* =========================================================
   SERVICE WORKER
   ========================================================= */

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./service-worker.js")
      .then(() => {
        console.log("Service worker registered.");
      })
      .catch((error) => {
        console.warn("Service worker registration failed:", error);
      });
  });
}