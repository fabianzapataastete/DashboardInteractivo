const CSV_PATH = "PruebaChatGPT_DashBoardOnLine.csv";
const MONTH_ORDER = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const COLORS = ["#20d4ea", "#8d3ff2", "#19d0be", "#55a5ff", "#ff5e9f", "#a176ff", "#12a6c8", "#6f4cff"];

const state = {
  rows: [],
  filters: {
    period: "Todos",
    region: "Todos",
    segment: "Todos",
    category: "Todos",
    status: "Todos",
    seller: "Todos",
    search: ""
  },
  sort: "date-desc",
  sourceName: CSV_PATH
};

const els = {
  dataStatus: document.querySelector("#dataStatus"),
  activeFilters: document.querySelector("#activeFilters"),
  refreshData: document.querySelector("#refreshData"),
  clearFilters: document.querySelector("#clearFilters"),
  csvFileInput: document.querySelector("#csvFileInput"),
  searchInput: document.querySelector("#searchInput"),
  periodFilter: document.querySelector("#periodFilter"),
  regionFilter: document.querySelector("#regionFilter"),
  segmentFilter: document.querySelector("#segmentFilter"),
  categoryFilter: document.querySelector("#categoryFilter"),
  statusFilter: document.querySelector("#statusFilter"),
  sellerFilter: document.querySelector("#sellerFilter"),
  sortTable: document.querySelector("#sortTable"),
  kpiRevenue: document.querySelector("#kpiRevenue"),
  kpiRevenueNote: document.querySelector("#kpiRevenueNote"),
  kpiTicket: document.querySelector("#kpiTicket"),
  kpiTicketNote: document.querySelector("#kpiTicketNote"),
  kpiQuantity: document.querySelector("#kpiQuantity"),
  kpiQuantityNote: document.querySelector("#kpiQuantityNote"),
  kpiPending: document.querySelector("#kpiPending"),
  kpiPendingNote: document.querySelector("#kpiPendingNote"),
  kpiDiscount: document.querySelector("#kpiDiscount"),
  kpiDiscountNote: document.querySelector("#kpiDiscountNote"),
  monthlyChart: document.querySelector("#monthlyChart"),
  categoryDonut: document.querySelector("#categoryDonut"),
  categoryLegend: document.querySelector("#categoryLegend"),
  regionChart: document.querySelector("#regionChart"),
  statusList: document.querySelector("#statusList"),
  sellerRanking: document.querySelector("#sellerRanking"),
  productRanking: document.querySelector("#productRanking"),
  tableSummary: document.querySelector("#tableSummary"),
  salesTableBody: document.querySelector("#salesTableBody")
};

document.addEventListener("DOMContentLoaded", () => {
  bindEvents();
  loadCsvFromProject();
});

function bindEvents() {
  els.refreshData.addEventListener("click", loadCsvFromProject);
  els.clearFilters.addEventListener("click", clearFilters);
  els.csvFileInput.addEventListener("change", handleManualFile);
  els.searchInput.addEventListener("input", (event) => {
    state.filters.search = event.target.value.trim();
    render();
  });
  els.sortTable.addEventListener("change", (event) => {
    state.sort = event.target.value;
    renderTable(getFilteredRows());
  });

  [
    ["period", els.periodFilter],
    ["region", els.regionFilter],
    ["segment", els.segmentFilter],
    ["category", els.categoryFilter],
    ["status", els.statusFilter],
    ["seller", els.sellerFilter]
  ].forEach(([key, element]) => {
    element.addEventListener("change", (event) => {
      state.filters[key] = event.target.value;
      render();
    });
  });
}

async function loadCsvFromProject() {
  setStatus("Leyendo archivo CSV...");
  try {
    const response = await fetch(`${CSV_PATH}?v=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`No se pudo cargar ${CSV_PATH}`);
    }
    const text = decodeCsvBuffer(await response.arrayBuffer());
    loadRowsFromText(text, CSV_PATH);
  } catch (error) {
    setStatus("No se pudo leer el CSV automaticamente. Usa Cargar CSV manual o abre el dashboard desde un servidor local.");
    console.error(error);
  }
}

function handleManualFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  file
    .arrayBuffer()
    .then((buffer) => loadRowsFromText(decodeCsvBuffer(buffer), file.name))
    .catch(() => setStatus("No se pudo leer el archivo seleccionado."));
}

function decodeCsvBuffer(buffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

function loadRowsFromText(text, sourceName) {
  const parsed = parseCsv(text);
  state.rows = parsed.map(normalizeRow).filter((row) => row.id && !Number.isNaN(row.totalNeto));
  state.sourceName = sourceName;
  syncFiltersWithData();
  render();
  const now = new Date().toLocaleString("es-CL", { dateStyle: "short", timeStyle: "short" });
  setStatus(`${state.rows.length} registros cargados desde ${sourceName}. Ultima actualizacion: ${now}`);
}

function parseCsv(text) {
  const cleanText = text.replace(/^\uFEFF/, "").trim();
  const lines = cleanText.split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const headers = splitCsvLine(lines.shift()).map((header) => header.trim());
  return lines.map((line) => {
    const values = splitCsvLine(line);
    return headers.reduce((record, header, index) => {
      record[header] = (values[index] || "").trim();
      return record;
    }, {});
  });
}

function splitCsvLine(line) {
  const values = [];
  let current = "";
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];
    if (char === '"' && next === '"') {
      current += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ";" && !quoted) {
      values.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  values.push(current);
  return values;
}

function normalizeRow(row) {
  const date = parseDate(row.Fecha);
  return {
    id: row["ID Venta"] || "",
    fecha: row.Fecha || "",
    date,
    year: row["Año"] || "",
    month: row.Mes || "",
    period: `${row.Trimestre || ""} - ${capitalize(row.Mes || "")}`,
    quarter: row.Trimestre || "",
    region: row["Región"] || "",
    branch: row.Sucursal || "",
    seller: row.Vendedor || "",
    client: row.Cliente || "",
    segment: row["Segmento Cliente"] || "",
    category: row["Categoría"] || "",
    product: row.Producto || "",
    quantity: parseNumber(row.Cantidad),
    unitPrice: parseMoney(row["Precio Unitario"]),
    discount: parsePercent(row["Descuento %"]),
    totalBruto: parseMoney(row["Total Bruto"]),
    totalNeto: parseMoney(row["Total Neto"]),
    payment: row["Método de Pago"] || "",
    status: row.Estado || ""
  };
}

function parseDate(value) {
  const [day, month, year] = String(value || "").split("-").map(Number);
  return new Date(year, month - 1, day);
}

function parseMoney(value) {
  return Number(String(value || "").replace(/[^\d-]/g, "")) || 0;
}

function parseNumber(value) {
  return Number(String(value || "").replace(",", ".")) || 0;
}

function parsePercent(value) {
  return (Number(String(value || "").replace(/[^\d.-]/g, "")) || 0) / 100;
}

function syncFiltersWithData() {
  fillSelect(els.periodFilter, uniquePeriods(), state.filters.period);
  fillSelect(els.regionFilter, unique("region"), state.filters.region);
  fillSelect(els.segmentFilter, unique("segment"), state.filters.segment);
  fillSelect(els.categoryFilter, unique("category"), state.filters.category);
  fillSelect(els.statusFilter, unique("status"), state.filters.status);
  fillSelect(els.sellerFilter, unique("seller"), state.filters.seller);
}

function fillSelect(select, options, current) {
  select.innerHTML = "";
  ["Todos", ...options].forEach((option) => {
    const element = document.createElement("option");
    element.value = option;
    element.textContent = option;
    select.appendChild(element);
  });
  select.value = options.includes(current) ? current : "Todos";
  updateFilterFromElement(select);
}

function updateFilterFromElement(select) {
  const key = {
    periodFilter: "period",
    regionFilter: "region",
    segmentFilter: "segment",
    categoryFilter: "category",
    statusFilter: "status",
    sellerFilter: "seller"
  }[select.id];
  if (key) state.filters[key] = select.value;
}

function unique(key) {
  return [...new Set(state.rows.map((row) => row[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
}

function uniquePeriods() {
  return [...new Set(state.rows.map((row) => row.period).filter(Boolean))].sort((a, b) => {
    const monthA = a.split(" - ")[1]?.toLowerCase() || "";
    const monthB = b.split(" - ")[1]?.toLowerCase() || "";
    return MONTH_ORDER.indexOf(monthA) - MONTH_ORDER.indexOf(monthB);
  });
}

function getFilteredRows() {
  const search = normalizeText(state.filters.search);
  return state.rows.filter((row) => {
    const matchesSelects =
      matches(row.period, state.filters.period) &&
      matches(row.region, state.filters.region) &&
      matches(row.segment, state.filters.segment) &&
      matches(row.category, state.filters.category) &&
      matches(row.status, state.filters.status) &&
      matches(row.seller, state.filters.seller);

    if (!matchesSelects) return false;
    if (!search) return true;

    return [row.client, row.product, row.seller, row.region, row.category, row.segment, row.payment]
      .map(normalizeText)
      .some((value) => value.includes(search));
  });
}

function matches(value, selected) {
  return selected === "Todos" || value === selected;
}

function render() {
  const rows = getFilteredRows();
  renderActiveFilters();
  renderKpis(rows);
  renderMonthlyChart(rows);
  renderDonut(rows);
  renderRegionChart(rows);
  renderStatusList(rows);
  renderRanking(els.sellerRanking, groupSum(rows, "seller"), "seller", 5);
  renderRanking(els.productRanking, groupSum(rows, "product"), "product", 5);
  renderTable(rows);
}

function renderActiveFilters() {
  const labels = {
    period: "Periodo",
    region: "Region",
    segment: "Segmento",
    category: "Categoria",
    status: "Estado",
    seller: "Vendedor",
    search: "Busqueda"
  };
  const active = Object.entries(state.filters).filter(([, value]) => value && value !== "Todos");
  els.activeFilters.innerHTML = "";
  if (!active.length) {
    els.activeFilters.innerHTML = `<span class="filter-chip">Vista general sin filtros activos</span>`;
    return;
  }

  active.forEach(([key, value]) => {
    const chip = document.createElement("button");
    chip.className = "filter-chip";
    chip.type = "button";
    chip.textContent = `${labels[key]}: ${value} x`;
    chip.addEventListener("click", () => {
      state.filters[key] = key === "search" ? "" : "Todos";
      syncInputsFromState();
      render();
    });
    els.activeFilters.appendChild(chip);
  });
}

function renderKpis(rows) {
  const revenue = sum(rows, "totalNeto");
  const gross = sum(rows, "totalBruto");
  const quantity = sum(rows, "quantity");
  const pendingRows = rows.filter((row) => row.status.toLowerCase() === "pendiente");
  const discount = gross ? (gross - revenue) / gross : 0;

  els.kpiRevenue.textContent = money(revenue);
  els.kpiRevenueNote.textContent = `${rows.length} ventas filtradas`;
  els.kpiTicket.textContent = money(rows.length ? revenue / rows.length : 0);
  els.kpiTicketNote.textContent = `${money(rows.length ? revenue / Math.max(1, quantity) : 0)} por unidad`;
  els.kpiQuantity.textContent = number(quantity);
  els.kpiQuantityNote.textContent = `${uniqueCount(rows, "product")} productos/servicios`;
  els.kpiPending.textContent = money(sum(pendingRows, "totalNeto"));
  els.kpiPendingNote.textContent = `${pendingRows.length} operaciones pendientes`;
  els.kpiDiscount.textContent = percent(discount);
  els.kpiDiscountNote.textContent = `Bruto ${money(gross)}`;
}

function renderMonthlyChart(rows) {
  const grouped = MONTH_ORDER.map((month) => ({
    key: month,
    label: capitalize(month).slice(0, 3),
    value: sum(rows.filter((row) => row.month.toLowerCase() === month), "totalNeto")
  })).filter((item) => item.value > 0);

  const max = Math.max(...grouped.map((item) => item.value), 1);
  els.monthlyChart.innerHTML = grouped.length ? "" : emptyState("Sin datos para graficar.");

  grouped.forEach((item) => {
    const bar = document.createElement("div");
    bar.className = "bar-item";
    bar.title = `${capitalize(item.key)}: ${money(item.value)}`;
    bar.innerHTML = `
      <div class="bar-track"><div class="bar-fill" style="height:${Math.max(4, (item.value / max) * 100)}%"></div></div>
      <div class="bar-value">${compactMoney(item.value)}</div>
      <div class="bar-label">${item.label}</div>
    `;
    bar.addEventListener("click", () => {
      const period = uniquePeriods().find((value) => value.toLowerCase().includes(item.key));
      if (period) applyFilter("period", period);
    });
    els.monthlyChart.appendChild(bar);
  });
}

function renderDonut(rows) {
  const grouped = groupSum(rows, "category");
  const total = grouped.reduce((acc, item) => acc + item.value, 0);
  els.categoryDonut.innerHTML = "";
  els.categoryLegend.innerHTML = "";

  if (!grouped.length || total <= 0) {
    els.categoryLegend.innerHTML = emptyState("Sin categorias.");
    return;
  }

  const radius = 78;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const base = svgElement("circle", {
    cx: 110,
    cy: 110,
    r: radius,
    fill: "none",
    stroke: "#eef2f7",
    "stroke-width": 34
  });
  els.categoryDonut.appendChild(base);

  grouped.forEach((item, index) => {
    const valueLength = (item.value / total) * circumference;
    const slice = svgElement("circle", {
      class: "donut-slice",
      cx: 110,
      cy: 110,
      r: radius,
      fill: "none",
      stroke: COLORS[index % COLORS.length],
      "stroke-width": 34,
      "stroke-dasharray": `${valueLength} ${circumference - valueLength}`,
      "stroke-dashoffset": -offset,
      "stroke-linecap": "butt",
      transform: "rotate(-90 110 110)"
    });
    slice.addEventListener("click", () => applyFilter("category", item.key));
    els.categoryDonut.appendChild(slice);
    offset += valueLength;

    const legend = document.createElement("div");
    legend.className = "legend-item";
    legend.innerHTML = `
      <span class="legend-dot" style="background:${COLORS[index % COLORS.length]}"></span>
      <strong>${escapeHtml(item.key)}</strong>
      <span>${percent(item.value / total)}</span>
    `;
    legend.addEventListener("click", () => applyFilter("category", item.key));
    els.categoryLegend.appendChild(legend);
  });

  const center = svgElement("text", {
    x: 110,
    y: 105,
    "text-anchor": "middle",
    "font-size": 18,
    "font-weight": 800,
    fill: "#172033"
  });
  center.textContent = compactMoney(total);
  const centerSub = svgElement("text", {
    x: 110,
    y: 128,
    "text-anchor": "middle",
    "font-size": 11,
    fill: "#667085"
  });
  centerSub.textContent = "Total neto";
  els.categoryDonut.append(center, centerSub);
}

function renderRegionChart(rows) {
  const grouped = groupSum(rows, "region");
  renderHorizontalRows(els.regionChart, grouped, "region");
}

function renderStatusList(rows) {
  const grouped = groupSum(rows, "status");
  const total = Math.max(sum(rows, "totalNeto"), 1);
  els.statusList.innerHTML = grouped.length ? "" : emptyState("Sin estados.");
  grouped.forEach((item) => {
    const element = document.createElement("div");
    element.className = "status-item";
    const className = item.key.toLowerCase().includes("pagado")
      ? "paid"
      : item.key.toLowerCase().includes("pendiente")
        ? "pending"
        : "cancelled";
    element.innerHTML = `
      <div class="status-meta"><strong>${escapeHtml(item.key)}</strong><span>${money(item.value)}</span></div>
      <div class="status-track"><div class="status-fill ${className}" style="width:${(item.value / total) * 100}%"></div></div>
    `;
    element.addEventListener("click", () => applyFilter("status", item.key));
    els.statusList.appendChild(element);
  });
}

function renderHorizontalRows(container, grouped, filterKey) {
  const max = Math.max(...grouped.map((item) => item.value), 1);
  container.innerHTML = grouped.length ? "" : emptyState("Sin datos.");
  grouped.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "chart-row";
    row.innerHTML = `
      <div class="row-meta"><strong>${escapeHtml(item.key)}</strong><span>${money(item.value)}</span></div>
      <div class="row-track"><div class="row-fill" style="width:${(item.value / max) * 100}%; background:${COLORS[index % COLORS.length]}"></div></div>
    `;
    row.addEventListener("click", () => applyFilter(filterKey, item.key));
    container.appendChild(row);
  });
}

function renderRanking(container, grouped, filterKey, limit) {
  const data = grouped.slice(0, limit);
  const max = Math.max(...data.map((item) => item.value), 1);
  container.innerHTML = data.length ? "" : emptyState("Sin datos.");
  data.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "ranking-item";
    row.innerHTML = `
      <div class="rank-meta"><strong>${index + 1}. ${escapeHtml(item.key)}</strong><span>${money(item.value)}</span></div>
      <div class="rank-track"><div class="rank-fill" style="width:${(item.value / max) * 100}%; background:${COLORS[index % COLORS.length]}"></div></div>
    `;
    row.addEventListener("click", () => {
      if (filterKey === "product") {
        state.filters.search = item.key;
        syncInputsFromState();
        render();
        return;
      }
      applyFilter("seller", item.key);
    });
    container.appendChild(row);
  });
}

function renderTable(rows) {
  const sorted = [...rows].sort(getSorter(state.sort));
  els.salesTableBody.innerHTML = "";
  els.tableSummary.textContent = `Mostrando ${sorted.length} de ${state.rows.length} registros.`;

  if (!sorted.length) {
    els.salesTableBody.innerHTML = `<tr><td colspan="9" class="empty-state">No hay registros para los filtros seleccionados.</td></tr>`;
    return;
  }

  sorted.slice(0, 250).forEach((row) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(row.fecha)}</td>
      <td>${escapeHtml(row.client)}</td>
      <td>${escapeHtml(row.region)}</td>
      <td>${escapeHtml(row.seller)}</td>
      <td>${escapeHtml(row.category)}</td>
      <td>${escapeHtml(row.product)}</td>
      <td class="numeric">${number(row.quantity)}</td>
      <td class="numeric">${money(row.totalNeto)}</td>
      <td><span class="badge ${escapeHtml(row.status)}">${escapeHtml(row.status)}</span></td>
    `;
    els.salesTableBody.appendChild(tr);
  });
}

function getSorter(sort) {
  const sorters = {
    "date-desc": (a, b) => b.date - a.date,
    "revenue-desc": (a, b) => b.totalNeto - a.totalNeto,
    "revenue-asc": (a, b) => a.totalNeto - b.totalNeto,
    "client-asc": (a, b) => a.client.localeCompare(b.client, "es")
  };
  return sorters[sort] || sorters["date-desc"];
}

function groupSum(rows, key) {
  const map = new Map();
  rows.forEach((row) => {
    if (!row[key]) return;
    map.set(row[key], (map.get(row[key]) || 0) + row.totalNeto);
  });
  return [...map.entries()]
    .map(([itemKey, value]) => ({ key: itemKey, value }))
    .sort((a, b) => b.value - a.value);
}

function sum(rows, key) {
  return rows.reduce((acc, row) => acc + (Number(row[key]) || 0), 0);
}

function uniqueCount(rows, key) {
  return new Set(rows.map((row) => row[key]).filter(Boolean)).size;
}

function applyFilter(key, value) {
  state.filters[key] = value;
  syncInputsFromState();
  render();
}

function syncInputsFromState() {
  els.periodFilter.value = state.filters.period;
  els.regionFilter.value = state.filters.region;
  els.segmentFilter.value = state.filters.segment;
  els.categoryFilter.value = state.filters.category;
  els.statusFilter.value = state.filters.status;
  els.sellerFilter.value = state.filters.seller;
  els.searchInput.value = state.filters.search;
}

function clearFilters() {
  Object.keys(state.filters).forEach((key) => {
    state.filters[key] = key === "search" ? "" : "Todos";
  });
  syncInputsFromState();
  render();
}

function setStatus(message) {
  els.dataStatus.textContent = message;
}

function money(value) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0
  }).format(value || 0);
}

function compactMoney(value) {
  return new Intl.NumberFormat("es-CL", {
    notation: "compact",
    compactDisplay: "short",
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 1
  }).format(value || 0);
}

function number(value) {
  return new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 }).format(value || 0);
}

function percent(value) {
  return new Intl.NumberFormat("es-CL", {
    style: "percent",
    maximumFractionDigits: 1
  }).format(value || 0);
}

function capitalize(value) {
  return String(value || "").charAt(0).toUpperCase() + String(value || "").slice(1);
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function emptyState(message) {
  return `<div class="empty-state">${message}</div>`;
}

function svgElement(tag, attrs) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, value));
  return element;
}
