const state = {
  activeTool: "boundary",
  boundary: [],
  mainline: [],
  blocks: [],
  blockDraft: [],
  points: {
    source: null,
    reservoir: null,
    pump: null,
    obstacle: [],
  },
};

const tracker = {
  watchId: null,
  lastPoint: null,
  captured: 0,
};

const toolLabels = {
  boundary: "Field boundary tool",
  source: "Water source tool",
  reservoir: "Reservoir tool",
  pump: "Pump location tool",
  mainline: "Pipe route tool",
  block: "Crop block tool",
  obstacle: "Obstacle tool",
};

const wizard = [
  { tool: "boundary", text: "Step 1: walk or tap around the field boundary. Finish the shape when the field is closed." },
  { tool: "source", text: "Step 2: mark the water source, such as borehole, river intake, dam, or municipal connection." },
  { tool: "reservoir", text: "Step 3: mark the reservoir, tank, or storage location if the system uses one." },
  { tool: "pump", text: "Step 4: mark the pump house or proposed pump position." },
  { tool: "mainline", text: "Step 5: optionally trace the proposed pipe route. If skipped, the app estimates straight-line pipe distance from source to pump, reservoir, and field." },
  { tool: "block", text: "Step 6: map crop blocks or zones inside the boundary. Finish each block shape." },
  { tool: "obstacle", text: "Step 7: add obstacles, roads, buildings, and other points the design should avoid." },
];

const cropDefaults = {
  tomato: { etc: 5.5, kc: 1.15 },
  maize: { etc: 4.8, kc: 1.05 },
  avocado: { etc: 4.2, kc: 0.95 },
  banana: { etc: 6.2, kc: 1.2 },
  onion: { etc: 4.4, kc: 1.0 },
  custom: { etc: 5.0, kc: 1.0 },
};

const soilFactors = {
  sand: 1.15,
  loam: 1,
  clay: 0.9,
  silt: 0.95,
};

const els = {
  mapCanvas: document.querySelector("#mapCanvas"),
  mapLayers: document.querySelector("#mapLayers"),
  toolGrid: document.querySelector("#toolGrid"),
  activeToolLabel: document.querySelector("#activeToolLabel"),
  finishShape: document.querySelector("#finishShape"),
  gpsButton: document.querySelector("#gpsButton"),
  trackButton: document.querySelector("#trackButton"),
  trackSpacing: document.querySelector("#trackSpacing"),
  trackStatus: document.querySelector("#trackStatus"),
  addManualPoint: document.querySelector("#addManualPoint"),
  latInput: document.querySelector("#latInput"),
  lngInput: document.querySelector("#lngInput"),
  elevInput: document.querySelector("#elevInput"),
  dataList: document.querySelector("#dataList"),
  wizardPrompt: document.querySelector("#wizardPrompt"),
  wizardStep: document.querySelector("#wizardStep"),
  projectName: document.querySelector("#projectName"),
  cropType: document.querySelector("#cropType"),
  soilType: document.querySelector("#soilType"),
  sourceFlow: document.querySelector("#sourceFlow"),
  runtime: document.querySelector("#runtime"),
  emitterFlow: document.querySelector("#emitterFlow"),
  emitterSpacing: document.querySelector("#emitterSpacing"),
  rowSpacing: document.querySelector("#rowSpacing"),
  irrigationType: document.querySelector("#irrigationType"),
  areaMetric: document.querySelector("#areaMetric"),
  pipeMetric: document.querySelector("#pipeMetric"),
  zoneMetric: document.querySelector("#zoneMetric"),
  designSummary: document.querySelector("#designSummary"),
  pumpSummary: document.querySelector("#pumpSummary"),
  boqList: document.querySelector("#boqList"),
  mapTitle: document.querySelector("#mapTitle"),
  loadDemo: document.querySelector("#loadDemo"),
  clearData: document.querySelector("#clearData"),
  exportJson: document.querySelector("#exportJson"),
  exportCsv: document.querySelector("#exportCsv"),
};

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function point(lat, lng, elevation = null) {
  return {
    lat: Number(lat),
    lng: Number(lng),
    elevation: elevation === "" || elevation === null || Number.isNaN(Number(elevation)) ? null : Number(elevation),
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
  };
}

function getBounds() {
  const allPoints = [
    ...state.boundary,
    ...state.mainline,
    ...state.blockDraft,
    ...state.blocks.flat(),
    ...Object.values(state.points).flat().filter(Boolean),
  ];

  if (!allPoints.length) {
    return { minLat: -1.295, maxLat: -1.285, minLng: 36.815, maxLng: 36.829 };
  }

  const lats = allPoints.map((p) => p.lat);
  const lngs = allPoints.map((p) => p.lng);
  const latPad = Math.max((Math.max(...lats) - Math.min(...lats)) * 0.18, 0.0008);
  const lngPad = Math.max((Math.max(...lngs) - Math.min(...lngs)) * 0.18, 0.0008);
  return {
    minLat: Math.min(...lats) - latPad,
    maxLat: Math.max(...lats) + latPad,
    minLng: Math.min(...lngs) - lngPad,
    maxLng: Math.max(...lngs) + lngPad,
  };
}

function project(p) {
  const bounds = getBounds();
  const width = 1000;
  const height = 680;
  const x = ((p.lng - bounds.minLng) / (bounds.maxLng - bounds.minLng || 1)) * width;
  const y = height - ((p.lat - bounds.minLat) / (bounds.maxLat - bounds.minLat || 1)) * height;
  return { x, y };
}

function unproject(x, y) {
  const bounds = getBounds();
  const lat = bounds.minLat + ((680 - y) / 680) * (bounds.maxLat - bounds.minLat);
  const lng = bounds.minLng + (x / 1000) * (bounds.maxLng - bounds.minLng);
  return point(lat, lng, null);
}

function haversine(a, b) {
  const radius = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(h));
}

function pathLength(points) {
  return points.slice(1).reduce((sum, p, index) => sum + haversine(points[index], p), 0);
}

function getPolygonCentroid(points) {
  if (!points.length) return null;
  const sums = points.reduce((acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }), { lat: 0, lng: 0 });
  return point(sums.lat / points.length, sums.lng / points.length, null);
}

function getNearestPoint(origin, points) {
  if (!origin || !points.length) return null;
  return points.reduce((nearest, candidate) => {
    if (!nearest) return candidate;
    return haversine(origin, candidate) < haversine(origin, nearest) ? candidate : nearest;
  }, null);
}

function getInferredPipeRoute() {
  const assets = [
    state.points.source ? { label: "Source", point: state.points.source } : null,
    state.points.pump ? { label: "Pump", point: state.points.pump } : null,
    state.points.reservoir ? { label: "Reservoir", point: state.points.reservoir } : null,
  ].filter(Boolean);
  const lastAsset = assets[assets.length - 1]?.point;
  const fieldPoint = state.boundary.length ? getNearestPoint(lastAsset || getPolygonCentroid(state.boundary), state.boundary) : null;
  const route = [...assets];

  if (fieldPoint) {
    const alreadyIncluded = route.some((item) => haversine(item.point, fieldPoint) < 0.1);
    if (!alreadyIncluded) route.push({ label: "Field", point: fieldPoint });
  }

  const routePoints = route.map((item) => item.point);
  const segments = route.slice(1).map((item, index) => ({
    label: `${route[index].label} to ${item.label}`,
    length: haversine(route[index].point, item.point),
  }));

  return {
    mode: state.mainline.length >= 2 ? "traced" : "estimated",
    points: state.mainline.length >= 2 ? state.mainline : routePoints,
    length: state.mainline.length >= 2 ? pathLength(state.mainline) : pathLength(routePoints),
    segments,
  };
}

function polygonArea(points) {
  if (points.length < 3) return 0;
  const meanLat = points.reduce((sum, p) => sum + p.lat, 0) / points.length;
  const metersPerDegLat = 111132;
  const metersPerDegLng = 111320 * Math.cos((meanLat * Math.PI) / 180);
  const projected = points.map((p) => ({ x: p.lng * metersPerDegLng, y: p.lat * metersPerDegLat }));
  const area = projected.reduce((sum, p, index) => {
    const next = projected[(index + 1) % projected.length];
    return sum + p.x * next.y - next.x * p.y;
  }, 0);
  return Math.abs(area / 2);
}

function setTool(tool) {
  if (tracker.watchId !== null && !canTrackTool(tool)) {
    stopTracking("Tracking stopped because this tool captures single points.");
  }
  state.activeTool = tool;
  document.querySelectorAll(".tool-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.tool === tool);
  });
  els.activeToolLabel.textContent = toolLabels[tool];
  updateWizard();
}

function canTrackTool(tool) {
  return ["boundary", "mainline", "block"].includes(tool);
}

function addSurveyPoint(p) {
  if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return;

  if (state.activeTool === "boundary") state.boundary.push(p);
  if (state.activeTool === "mainline") state.mainline.push(p);
  if (state.activeTool === "block") state.blockDraft.push(p);
  if (["source", "reservoir", "pump"].includes(state.activeTool)) state.points[state.activeTool] = p;
  if (state.activeTool === "obstacle") state.points.obstacle.push(p);

  render();
}

function addTrackedPoint(position) {
  const altitude = position.coords.altitude === null ? null : position.coords.altitude;
  const nextPoint = point(position.coords.latitude, position.coords.longitude, altitude);
  const minDistance = Math.max(toNumber(els.trackSpacing.value, 5), 1);
  const distance = tracker.lastPoint ? haversine(tracker.lastPoint, nextPoint) : Infinity;

  if (distance < minDistance) {
    updateTrackStatus(`Tracking ${toolLabels[state.activeTool].toLowerCase()}: waiting for ${minDistance} m movement`);
    return;
  }

  tracker.lastPoint = nextPoint;
  tracker.captured += 1;
  addSurveyPoint(nextPoint);
  updateTrackStatus(`Tracking ${toolLabels[state.activeTool].toLowerCase()}: ${tracker.captured} points saved`);
}

function updateTrackStatus(message) {
  els.trackStatus.textContent = message;
}

function startTracking() {
  if (!navigator.geolocation) {
    alert("GPS tracking is not available in this browser. Use manual entry or map taps instead.");
    return;
  }

  if (!canTrackTool(state.activeTool)) {
    alert("GPS tracking is for field boundaries, pipe routes, and crop blocks. Use current GPS for single-point features.");
    return;
  }

  tracker.lastPoint = null;
  tracker.captured = 0;
  tracker.watchId = navigator.geolocation.watchPosition(
    addTrackedPoint,
    () => {
      stopTracking("GPS tracking stopped. Location permission was denied or the signal was unavailable.");
    },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
  );

  els.trackButton.textContent = "Stop GPS track";
  els.trackButton.classList.add("tracking");
  updateTrackStatus(`Tracking ${toolLabels[state.activeTool].toLowerCase()}: waiting for GPS fix`);
}

function stopTracking(message = "Tracking is off") {
  if (tracker.watchId !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(tracker.watchId);
  }
  tracker.watchId = null;
  tracker.lastPoint = null;
  els.trackButton.textContent = "Start GPS track";
  els.trackButton.classList.remove("tracking");
  updateTrackStatus(message);
}

function toggleTracking() {
  if (tracker.watchId === null) {
    startTracking();
  } else {
    stopTracking(`Tracking saved ${tracker.captured} points`);
  }
}

function finishShape() {
  if (tracker.watchId !== null) {
    stopTracking(`Tracking saved ${tracker.captured} points`);
  }
  if (state.activeTool === "block" && state.blockDraft.length >= 3) {
    state.blocks.push([...state.blockDraft]);
    state.blockDraft = [];
  }
  if (state.activeTool === "boundary" && state.boundary.length >= 3) {
    const nextStep = wizard.find((step) => step.tool === "source");
    setTool(nextStep.tool);
  }
  render();
}

function linePoints(points) {
  return points.map((p) => {
    const projected = project(p);
    return `${projected.x},${projected.y}`;
  }).join(" ");
}

function drawPolygon(points, className, fill, stroke) {
  if (points.length < 2) return "";
  const opacity = points.length >= 3 ? 0.22 : 0;
  return `<polygon points="${linePoints(points)}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="4" stroke-linejoin="round" />`;
}

function drawPath(points, stroke, width = 5) {
  if (points.length < 2) return "";
  return `<polyline points="${linePoints(points)}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" />`;
}

function drawDashedPath(points, stroke, width = 5) {
  if (points.length < 2) return "";
  return `<polyline points="${linePoints(points)}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="14 12" opacity="0.72" />`;
}

function drawMarker(p, label, color) {
  const { x, y } = project(p);
  const elevation = p.elevation !== null ? `${Math.round(p.elevation)}m` : "";
  return `
    <g>
      <circle cx="${x}" cy="${y}" r="11" fill="${color}" stroke="white" stroke-width="4" />
      <text x="${x + 15}" y="${y - 7}" class="point-label" fill="#17211b" font-size="18">${label}</text>
      <text x="${x + 15}" y="${y + 13}" class="point-label" fill="#66736b" font-size="13">${elevation}</text>
    </g>
  `;
}

function renderMap() {
  const blockShapes = state.blocks.map((block) => drawPolygon(block, "block", "#6e57a8", "#6e57a8")).join("");
  const obstacleMarkers = state.points.obstacle.map((p, index) => drawMarker(p, `Obstacle ${index + 1}`, "#c85446")).join("");
  const pipeRoute = getInferredPipeRoute();
  const assets = [
    state.points.source ? drawMarker(state.points.source, "Water source", "#d69b2d") : "",
    state.points.reservoir ? drawMarker(state.points.reservoir, "Reservoir", "#2473a6") : "",
    state.points.pump ? drawMarker(state.points.pump, "Pump", "#1d7c49") : "",
    obstacleMarkers,
  ].join("");

  const pointDots = [...state.boundary, ...state.mainline, ...state.blockDraft].map((p) => {
    const { x, y } = project(p);
    return `<circle cx="${x}" cy="${y}" r="5" fill="#17211b" opacity="0.65" />`;
  }).join("");

  els.mapLayers.innerHTML = `
    ${drawPolygon(state.boundary, "boundary", "#1d7c49", "#1d7c49")}
    ${blockShapes}
    ${drawPolygon(state.blockDraft, "block-draft", "#6e57a8", "#6e57a8")}
    ${state.mainline.length >= 2 ? drawPath(state.mainline, "#2473a6", 7) : drawDashedPath(pipeRoute.points, "#2473a6", 6)}
    ${assets}
    ${pointDots}
  `;
}

function getDesign() {
  const areaM2 = polygonArea(state.boundary);
  const areaHa = areaM2 / 10000;
  const pipeRoute = getInferredPipeRoute();
  const mainlineLength = pipeRoute.length;
  const crop = cropDefaults[els.cropType.value] || cropDefaults.custom;
  const soilFactor = soilFactors[els.soilType.value] || 1;
  const dailyWaterM3 = areaM2 * (crop.etc / 1000) * soilFactor;
  const sourceFlow = Math.max(toNumber(els.sourceFlow.value, 0), 0);
  const runtime = Math.max(toNumber(els.runtime.value, 1), 1);
  const targetFlow = dailyWaterM3 / runtime;
  const practicalZoneFlow = Math.max(Math.min(sourceFlow || targetFlow, 18), 1);
  const zones = areaM2 > 0 ? Math.max(1, Math.ceil(targetFlow / practicalZoneFlow)) : 0;
  const zoneFlow = zones > 0 ? targetFlow / zones : 0;
  const rowSpacing = Math.max(toNumber(els.rowSpacing.value, 1.2), 0.1);
  const emitterSpacing = Math.max(toNumber(els.emitterSpacing.value, 0.3), 0.1);
  const lateralLength = areaM2 > 0 ? areaM2 / rowSpacing : 0;
  const emitterCount = Math.ceil(lateralLength / emitterSpacing);
  const source = state.points.source;
  const pump = state.points.pump;
  const reservoir = state.points.reservoir;
  const elevations = [source, pump, reservoir, ...state.boundary].filter((p) => p && p.elevation !== null);
  const minElev = elevations.length ? Math.min(...elevations.map((p) => p.elevation)) : 0;
  const maxElev = elevations.length ? Math.max(...elevations.map((p) => p.elevation)) : 0;
  const staticHead = Math.max(maxElev - minElev, 0);
  const operatingPressure = els.irrigationType.value === "sprinkler" ? 30 : els.irrigationType.value === "micro" ? 20 : 12;
  const frictionHead = mainlineLength * 0.025 + zones * 1.5;
  const filterLoss = 5;
  const totalHead = staticHead + operatingPressure + frictionHead + filterLoss;
  const pumpKw = zoneFlow > 0 ? (zoneFlow * totalHead * 9.81) / (3600 * 0.62) : 0;
  const reservoirM3 = dailyWaterM3 * 1.25;
  const pipeSize = choosePipe(zoneFlow, mainlineLength);

  return {
    areaM2,
    areaHa,
    mainlineLength,
    pipeRouteMode: pipeRoute.mode,
    pipeRouteSegments: pipeRoute.segments,
    dailyWaterM3,
    sourceFlow,
    targetFlow,
    zones,
    zoneFlow,
    lateralLength,
    emitterCount,
    staticHead,
    operatingPressure,
    frictionHead,
    totalHead,
    pumpKw,
    reservoirM3,
    pipeSize,
  };
}

function choosePipe(flowM3Hr, lengthM) {
  if (flowM3Hr <= 4) return lengthM > 120 ? "50 mm HDPE" : "40 mm HDPE";
  if (flowM3Hr <= 9) return lengthM > 180 ? "75 mm HDPE" : "63 mm HDPE";
  if (flowM3Hr <= 18) return lengthM > 220 ? "90 mm HDPE" : "75 mm HDPE";
  return "110 mm HDPE";
}

function row(label, value) {
  return `<div class="summary-row"><span>${label}</span><strong>${value}</strong></div>`;
}

function renderResults() {
  const design = getDesign();
  els.areaMetric.textContent = `${design.areaHa.toFixed(2)} ha`;
  els.pipeMetric.textContent = `${Math.round(design.mainlineLength)} m`;
  els.zoneMetric.textContent = `${design.zones}`;
  const segmentRows = design.pipeRouteMode === "estimated"
    ? design.pipeRouteSegments.map((segment) => row(segment.label, `${Math.round(segment.length)} m`))
    : [];

  els.designSummary.innerHTML = [
    row("Irrigated area", `${design.areaM2.toLocaleString(undefined, { maximumFractionDigits: 0 })} m²`),
    row("Pipe route source", design.pipeRouteMode === "traced" ? "Traced route" : "Estimated straight-line"),
    row("Daily crop water demand", `${design.dailyWaterM3.toFixed(1)} m³/day`),
    row("Required design flow", `${design.targetFlow.toFixed(1)} m³/hr`),
    row("Recommended zones", `${design.zones}`),
    row("Flow per zone", `${design.zoneFlow.toFixed(1)} m³/hr`),
    row("Estimated lateral length", `${Math.round(design.lateralLength)} m`),
    row("Estimated emitters", `${design.emitterCount.toLocaleString()}`),
  ].join("");

  els.pumpSummary.innerHTML = [
    row("Mainline pipe", design.pipeSize),
    row("Pipe route basis", design.pipeRouteMode === "traced" ? "Measured traced path" : "Straight-line estimate"),
    ...segmentRows,
    row("Static head", `${design.staticHead.toFixed(1)} m`),
    row("Operating pressure head", `${design.operatingPressure.toFixed(0)} m`),
    row("Friction and fittings allowance", `${design.frictionHead.toFixed(1)} m`),
    row("Total dynamic head", `${design.totalHead.toFixed(1)} m`),
    row("Pump duty", `${design.zoneFlow.toFixed(1)} m³/hr @ ${design.totalHead.toFixed(0)} m`),
    row("Estimated motor power", `${design.pumpKw.toFixed(1)} kW`),
  ].join("");

  const boq = getBoq(design);
  els.boqList.innerHTML = boq.map((item) => `
    <div class="boq-row">
      <span>${item.item}</span>
      <strong>${item.quantity}</strong>
    </div>
  `).join("");
}

function getBoq(design) {
  return [
    { item: design.pipeSize, quantity: `${Math.ceil(design.mainlineLength * 1.05)} m` },
    { item: "Drip laterals", quantity: `${Math.ceil(design.lateralLength * 1.08)} m` },
    { item: "Emitters", quantity: `${design.emitterCount.toLocaleString()} pcs` },
    { item: "Control valves", quantity: `${design.zones} pcs` },
    { item: "Screen/disc filter", quantity: `${Math.max(1, Math.ceil(design.zoneFlow / 15))} set` },
    { item: "Reservoir storage", quantity: `${design.reservoirM3.toFixed(0)} m³` },
    { item: "Pump", quantity: `${design.zoneFlow.toFixed(1)} m³/hr @ ${design.totalHead.toFixed(0)} m` },
  ];
}

function renderDataList() {
  const entries = [];
  if (state.boundary.length) entries.push(["Field boundary", `${state.boundary.length} GPS points`]);
  if (state.points.source) entries.push(["Water source", formatPoint(state.points.source)]);
  if (state.points.reservoir) entries.push(["Reservoir", formatPoint(state.points.reservoir)]);
  if (state.points.pump) entries.push(["Pump", formatPoint(state.points.pump)]);
  if (state.mainline.length) {
    entries.push(["Pipe route", `${state.mainline.length} points, ${Math.round(pathLength(state.mainline))} m`]);
  } else {
    const inferredRoute = getInferredPipeRoute();
    if (inferredRoute.length > 0) entries.push(["Pipe route", `Not traced; estimating ${Math.round(inferredRoute.length)} m straight-line`]);
  }
  if (state.blocks.length || state.blockDraft.length) entries.push(["Crop blocks", `${state.blocks.length} finished, ${state.blockDraft.length} draft points`]);
  if (state.points.obstacle.length) entries.push(["Obstacles", `${state.points.obstacle.length} points`]);
  els.dataList.innerHTML = entries.length
    ? entries.map(([title, detail]) => `<div class="data-item"><strong>${title}</strong><span>${detail}</span></div>`).join("")
    : `<div class="data-item"><strong>No field data yet</strong><span>Start by mapping the field boundary.</span></div>`;
}

function formatPoint(p) {
  const elevation = p.elevation !== null ? `, ${p.elevation.toFixed(1)} m` : "";
  return `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}${elevation}`;
}

function updateWizard() {
  const index = Math.max(0, wizard.findIndex((step) => step.tool === state.activeTool));
  els.wizardStep.textContent = `${index + 1} / ${wizard.length}`;
  els.wizardPrompt.textContent = wizard[index].text;
}

function render() {
  els.mapTitle.textContent = els.projectName.value || "Untitled irrigation survey";
  renderMap();
  renderDataList();
  renderResults();
}

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function exportProject() {
  const payload = {
    project: {
      name: els.projectName.value,
      crop: els.cropType.value,
      soil: els.soilType.value,
      irrigationType: els.irrigationType.value,
      sourceFlowM3Hr: toNumber(els.sourceFlow.value),
      dailyRuntimeHr: toNumber(els.runtime.value),
      emitterFlowLHr: toNumber(els.emitterFlow.value),
      emitterSpacingM: toNumber(els.emitterSpacing.value),
      rowSpacingM: toNumber(els.rowSpacing.value),
    },
    survey: state,
    engineering: getDesign(),
    boq: getBoq(getDesign()),
  };
  download("irrigation-field-design.json", JSON.stringify(payload, null, 2), "application/json");
}

function exportBoq() {
  const design = getDesign();
  const rows = [
    ["Project", els.projectName.value],
    ["Area ha", design.areaHa.toFixed(3)],
    ["Pump duty", `${design.zoneFlow.toFixed(1)} m3/hr @ ${design.totalHead.toFixed(0)} m`],
    [],
    ["Item", "Quantity"],
    ...getBoq(design).map((item) => [item.item, item.quantity]),
  ];
  download("irrigation-bill-of-quantities.csv", rows.map((row) => row.map((cell) => `"${cell ?? ""}"`).join(",")).join("\n"), "text/csv");
}

function loadDemo() {
  state.boundary = [
    point(-1.2898, 36.8182, 1617),
    point(-1.2876, 36.8219, 1621),
    point(-1.2891, 36.8258, 1624),
    point(-1.2923, 36.8244, 1628),
    point(-1.2927, 36.8199, 1622),
  ];
  state.mainline = [
    point(-1.2935, 36.8175, 1614),
    point(-1.2927, 36.8199, 1622),
    point(-1.2910, 36.8218, 1624),
    point(-1.2891, 36.8250, 1624),
  ];
  state.blocks = [
    [point(-1.2902, 36.8196), point(-1.2887, 36.8219), point(-1.2896, 36.8235), point(-1.2912, 36.8222)],
    [point(-1.2914, 36.8219), point(-1.2898, 36.8237), point(-1.2910, 36.8250), point(-1.2920, 36.8239)],
  ];
  state.blockDraft = [];
  state.points.source = point(-1.2935, 36.8175, 1614);
  state.points.reservoir = point(-1.2928, 36.8192, 1628);
  state.points.pump = point(-1.2929, 36.8182, 1616);
  state.points.obstacle = [point(-1.2904, 36.8242, 1625)];
  render();
}

function clearData() {
  stopTracking();
  state.boundary = [];
  state.mainline = [];
  state.blocks = [];
  state.blockDraft = [];
  state.points.source = null;
  state.points.reservoir = null;
  state.points.pump = null;
  state.points.obstacle = [];
  setTool("boundary");
  render();
}

els.toolGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-tool]");
  if (button) setTool(button.dataset.tool);
});

els.mapCanvas.addEventListener("click", (event) => {
  const rect = els.mapCanvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 1000;
  const y = ((event.clientY - rect.top) / rect.height) * 680;
  addSurveyPoint(unproject(x, y));
});

els.finishShape.addEventListener("click", finishShape);
els.trackButton.addEventListener("click", toggleTracking);

els.addManualPoint.addEventListener("click", () => {
  addSurveyPoint(point(els.latInput.value, els.lngInput.value, els.elevInput.value));
  els.latInput.value = "";
  els.lngInput.value = "";
  els.elevInput.value = "";
});

els.gpsButton.addEventListener("click", () => {
  if (!navigator.geolocation) {
    alert("GPS is not available in this browser. Enter coordinates manually or tap the map.");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const altitude = position.coords.altitude === null ? null : position.coords.altitude;
      addSurveyPoint(point(position.coords.latitude, position.coords.longitude, altitude));
    },
    () => alert("GPS permission was denied or the location could not be read."),
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
  );
});

[els.projectName, els.cropType, els.soilType, els.sourceFlow, els.runtime, els.emitterFlow, els.emitterSpacing, els.rowSpacing, els.irrigationType].forEach((el) => {
  el.addEventListener("input", render);
});

els.loadDemo.addEventListener("click", loadDemo);
els.clearData.addEventListener("click", clearData);
els.exportJson.addEventListener("click", exportProject);
els.exportCsv.addEventListener("click", exportBoq);

setTool("boundary");
render();
