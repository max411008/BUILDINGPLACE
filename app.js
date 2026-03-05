const paletteData = [
  { type: "machine", label: "機台", w: 140, h: 80, color: "#d4f2e8" },
  { type: "rack", label: "貨架", w: 120, h: 60, color: "#e5f0ff" },
  { type: "table", label: "工作台", w: 100, h: 70, color: "#fff0d8" },
  { type: "office", label: "辦公區", w: 180, h: 120, color: "#f2e8ff" },
  { type: "aisle", label: "走道", w: 220, h: 40, color: "#f0f0f0" },
  { type: "raw6m", label: "6M x 50CM 料格", w: 120, h: 24, color: "#ffe8cc", defaultVertical: true },
];

const board = document.getElementById("board");
const itemLayer = document.getElementById("itemLayer");
const selectionBox = document.getElementById("selectionBox");
const gridLayer = document.getElementById("gridLayer");
const flowLayer = document.getElementById("flowLayer");
const flowPolyline = document.getElementById("flowPolyline");
const planImage = document.getElementById("planImage");
const planInput = document.getElementById("planInput");
const useBundledPlanBtn = document.getElementById("useBundledPlanBtn");
const planOpacity = document.getElementById("planOpacity");
const gridToggle = document.getElementById("gridToggle");
const removePlanBtn = document.getElementById("removePlanBtn");
const boardSizeText = document.getElementById("boardSizeText");
const pxPerMeterInput = document.getElementById("pxPerMeterInput");
const materialLengthInput = document.getElementById("materialLengthInput");
const materialDepthInput = document.getElementById("materialDepthInput");
const aisleWidthInput = document.getElementById("aisleWidthInput");
const planHeightMeterInput = document.getElementById("planHeightMeterInput");
const calibrateByHeightBtn = document.getElementById("calibrateByHeightBtn");
const calibrate600Btn = document.getElementById("calibrate600Btn");
const calibrateStatus = document.getElementById("calibrateStatus");
const applyDemoBtn = document.getElementById("applyDemoBtn");
const flowWidthInput = document.getElementById("flowWidthInput");
const drawFlowBtn = document.getElementById("drawFlowBtn");
const clearFlowBtn = document.getElementById("clearFlowBtn");
const flowStatus = document.getElementById("flowStatus");
const autoLayoutBtn = document.getElementById("autoLayoutBtn");
const customNameInput = document.getElementById("customNameInput");
const customLengthInput = document.getElementById("customLengthInput");
const customWidthInput = document.getElementById("customWidthInput");
const customColorInput = document.getElementById("customColorInput");
const addCustomBlockBtn = document.getElementById("addCustomBlockBtn");
const rotateLeftBtn = document.getElementById("rotateLeftBtn");
const rotateRightBtn = document.getElementById("rotateRightBtn");
const moveUpBtn = document.getElementById("moveUpBtn");
const moveDownBtn = document.getElementById("moveDownBtn");
const moveLeftBtn = document.getElementById("moveLeftBtn");
const moveRightBtn = document.getElementById("moveRightBtn");
const alignXEndBtn = document.getElementById("alignXEndBtn");
const alignYCenterBtn = document.getElementById("alignYCenterBtn");
const groupBtn = document.getElementById("groupBtn");
const ungroupBtn = document.getElementById("ungroupBtn");
const materialHint = document.getElementById("materialHint");
const palette = document.getElementById("palette");
const saveBtn = document.getElementById("saveBtn");
const loadBtn = document.getElementById("loadBtn");
const exportBtn = document.getElementById("exportBtn");
const importBtn = document.getElementById("importBtn");
const duplicateBtn = document.getElementById("duplicateBtn");
const clearBtn = document.getElementById("clearBtn");
const importFileInput = document.getElementById("importFileInput");
const paletteTpl = document.getElementById("paletteItemTemplate");
const BUNDLED_PLAN_PATH = "assets/2f-plan.png";

const state = {
  items: [],
  dragId: null,
  selectedId: null,
  selectedIds: [],
  dragStartPointerX: 0,
  dragStartPointerY: 0,
  dragStartPositions: [],
  isSelecting: false,
  selectStartX: 0,
  selectStartY: 0,
  plan: {
    src: "",
    opacity: 78,
    showGrid: true,
    analysis: {
      width: 0,
      height: 0,
      integral: null,
      ready: false,
      darkRatioLimit: 0.2,
      borderDarkRatioLimit: 0.28,
      warnedTainted: false,
    },
  },
  material: {
    pxPerMeter: 19.3,
    lengthM: 6,
    depthM: 0.5,
    aisleWidthM: 0.75,
    planHeightM: 65.7,
    flowWidthM: 1.5,
  },
  calibration: {
    active: false,
    points: [],
  },
  flow: {
    drawing: false,
    points: [],
    autoPoints: [],
  },
};

function snap(value, gap = 5) {
  return Math.round(value / gap) * gap;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function uid() {
  return `item_${Date.now()}_${Math.random().toString(16).slice(2, 7)}`;
}

function groupId() {
  return `group_${Date.now()}_${Math.random().toString(16).slice(2, 7)}`;
}

function getRawMaterialSize() {
  const w = Math.max(20, Math.round(state.material.lengthM * state.material.pxPerMeter));
  const h = Math.max(12, Math.round(state.material.depthM * state.material.pxPerMeter));
  return { w, h };
}

function getDefByType(type) {
  const def = paletteData.find((p) => p.type === type);
  if (!def) return null;
  if (type !== "raw6m") return def;
  const dynamic = getRawMaterialSize();
  return { ...def, w: dynamic.w, h: dynamic.h };
}

function asVertical(def) {
  if (!def) return null;
  if (!def.defaultVertical || def.h >= def.w) {
    return { ...def, rotation: 0 };
  }
  return { ...def, w: def.h, h: def.w, rotation: 90 };
}

function getItemText(item) {
  if (typeof item.customName === "string" && item.customName.trim()) {
    return item.customName.trim();
  }
  return item.label;
}

function getNextRaw6mName() {
  const count = state.items.filter((i) => i.type === "raw6m").length + 1;
  return `料格-${count}`;
}

function setSelectedIds(ids) {
  const unique = [...new Set(ids)];
  state.selectedIds = unique;
  state.selectedId = unique.length ? unique[unique.length - 1] : null;
}

function isItemSelected(id) {
  return state.selectedIds.includes(id);
}

function clearSelection() {
  setSelectedIds([]);
}

function toBoardPoint(clientX, clientY) {
  const rect = board.getBoundingClientRect();
  return { x: clientX - rect.left, y: clientY - rect.top };
}

function getSelectionBounds(x1, y1, x2, y2) {
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    w: Math.abs(x2 - x1),
    h: Math.abs(y2 - y1),
  };
}

function updateSelectionBox(bounds) {
  selectionBox.style.display = "block";
  selectionBox.style.left = `${bounds.x}px`;
  selectionBox.style.top = `${bounds.y}px`;
  selectionBox.style.width = `${bounds.w}px`;
  selectionBox.style.height = `${bounds.h}px`;
}

function hideSelectionBox() {
  selectionBox.style.display = "none";
}

function rectsIntersect(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function getPlacedItemElement(target) {
  if (!(target instanceof Element)) return null;
  return target.closest(".placed-item");
}

function updateFlowStatus() {
  if (state.flow.drawing) {
    flowStatus.textContent = "動線繪製中：在圖上點擊新增節點，再按一次按鈕結束";
    return;
  }
  if (state.flow.points.length >= 2) {
    flowStatus.textContent = `已設定動線節點 ${state.flow.points.length} 個`;
    return;
  }
  flowStatus.textContent = "未設定動線時，系統會保留中央主動線";
}

function renderFlowPath() {
  const points = state.flow.points.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(" ");
  flowPolyline.setAttribute("points", points);
  flowLayer.style.display = state.flow.points.length >= 2 ? "block" : "none";
}

function setFlowDrawing(active) {
  state.flow.drawing = active;
  drawFlowBtn.textContent = active ? "完成動線" : "開始畫動線";
  updateFlowStatus();
}

function addFlowPoint(clientX, clientY) {
  const p = toBoardPoint(clientX, clientY);
  const w = getWorkingBounds();
  const x = clamp(p.x, w.x, w.x + w.w);
  const y = clamp(p.y, w.y, w.y + w.h);
  state.flow.points.push({ x, y });
  renderFlowPath();
  updateFlowStatus();
}

function clearFlowPath() {
  state.flow.points = [];
  state.flow.autoPoints = [];
  renderFlowPath();
  updateFlowStatus();
}

function getFlowSegments() {
  const pathPoints = state.flow.points.length >= 2 ? state.flow.points : state.flow.autoPoints;
  if (pathPoints.length >= 2) {
    return pathPoints.slice(1).map((p, i) => ({ a: pathPoints[i], b: p }));
  }
  const w = getWorkingBounds();
  const midX = Math.round(w.x + w.w / 2);
  return [{ a: { x: midX, y: w.y }, b: { x: midX, y: w.y + w.h } }];
}

function pointInRect(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

function ccw(a, b, c) {
  return (c.y - a.y) * (b.x - a.x) > (b.y - a.y) * (c.x - a.x);
}

function segmentsIntersect(a, b, c, d) {
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

function lineIntersectsRect(a, b, r) {
  if (pointInRect(a, r) || pointInRect(b, r)) return true;
  const p1 = { x: r.x, y: r.y };
  const p2 = { x: r.x + r.w, y: r.y };
  const p3 = { x: r.x + r.w, y: r.y + r.h };
  const p4 = { x: r.x, y: r.y + r.h };
  return (
    segmentsIntersect(a, b, p1, p2) ||
    segmentsIntersect(a, b, p2, p3) ||
    segmentsIntersect(a, b, p3, p4) ||
    segmentsIntersect(a, b, p4, p1)
  );
}

function rectConflictsFlow(rect, segments, corridorPx) {
  const expanded = {
    x: rect.x - corridorPx / 2,
    y: rect.y - corridorPx / 2,
    w: rect.w + corridorPx,
    h: rect.h + corridorPx,
  };
  return segments.some((s) => lineIntersectsRect(s.a, s.b, expanded));
}

function updateCalibrationStatus(text) {
  calibrateStatus.textContent = text;
}

function setCalibration600Mode(active) {
  state.calibration.active = active;
  state.calibration.points = [];
  calibrate600Btn.textContent = active ? "取消 600 校正" : "用 600 標註校正";
  updateCalibrationStatus(active ? "請點第 1 點（600 起點）" : "校正方式：先按按鈕，再點 600 的兩端");
}

function addCalibrationPoint(clientX, clientY) {
  const p = toBoardPoint(clientX, clientY);
  const w = getWorkingBounds();
  const x = clamp(p.x, w.x, w.x + w.w);
  const y = clamp(p.y, w.y, w.y + w.h);
  state.calibration.points.push({ x, y });

  if (state.calibration.points.length === 1) {
    updateCalibrationStatus("請點第 2 點（600 終點）");
    return;
  }

  const [a, b] = state.calibration.points;
  const distPx = Math.hypot(b.x - a.x, b.y - a.y);
  if (distPx < 5) {
    alert("兩點距離太短，請重試");
    setCalibration600Mode(true);
    return;
  }
  // 圖面標註 600 代表 600cm = 6m
  const next = clamp(Math.round((distPx / 6) * 10) / 10, 5, 120);
  state.material.pxPerMeter = next;
  syncMaterialInputs();
  createPalette();
  setCalibration600Mode(false);
  alert(`已用 600 標註校正：1m ≈ ${next}px`);
}

function getWorkingBounds() {
  const bw = board.clientWidth;
  const bh = board.clientHeight;
  if (!state.plan.src || !planImage.naturalWidth || !planImage.naturalHeight) {
    return { x: 0, y: 0, w: bw, h: bh };
  }
  const scale = Math.min(bw / planImage.naturalWidth, bh / planImage.naturalHeight);
  const w = Math.round(planImage.naturalWidth * scale);
  const h = Math.round(planImage.naturalHeight * scale);
  return {
    x: Math.round((bw - w) / 2),
    y: Math.round((bh - h) / 2),
    w,
    h,
  };
}

function sumFromIntegral(integral, stride, x1, y1, x2, y2) {
  return (
    integral[y2 * stride + x2] -
    integral[y1 * stride + x2] -
    integral[y2 * stride + x1] +
    integral[y1 * stride + x1]
  );
}

function buildPlanAnalysisMask() {
  const bw = board.clientWidth;
  const bh = board.clientHeight;
  state.plan.analysis.width = bw;
  state.plan.analysis.height = bh;
  state.plan.analysis.ready = false;
  state.plan.analysis.integral = null;
  if (!state.plan.src || !planImage.naturalWidth || !planImage.naturalHeight) return;

  const canvas = document.createElement("canvas");
  canvas.width = bw;
  canvas.height = bh;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, bw, bh);
  const w = getWorkingBounds();
  ctx.drawImage(planImage, w.x, w.y, w.w, w.h);
  let image;
  try {
    image = ctx.getImageData(0, 0, bw, bh).data;
  } catch {
    state.plan.analysis.ready = false;
    state.plan.analysis.integral = null;
    if (!state.plan.analysis.warnedTainted) {
      state.plan.analysis.warnedTainted = true;
      alert("底圖像素分析被瀏覽器限制，已自動改為不使用底圖遮罩。建議用本機伺服器開啟頁面。");
    }
    return;
  }
  const raw = new Uint8Array(bw * bh);

  for (let y = 0; y < bh; y += 1) {
    for (let x = 0; x < bw; x += 1) {
      const i = (y * bw + x) * 4;
      const r = image[i];
      const g = image[i + 1];
      const b = image[i + 2];
      const a = image[i + 3];
      const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
      if (a > 20 && luminance < 205) raw[y * bw + x] = 1;
    }
  }

  // 膨脹一次，讓牆線不會因太細而漏判
  const dilated = new Uint8Array(raw);
  for (let y = 1; y < bh - 1; y += 1) {
    for (let x = 1; x < bw - 1; x += 1) {
      const idx = y * bw + x;
      if (!raw[idx]) continue;
      dilated[idx - bw - 1] = 1;
      dilated[idx - bw] = 1;
      dilated[idx - bw + 1] = 1;
      dilated[idx - 1] = 1;
      dilated[idx + 1] = 1;
      dilated[idx + bw - 1] = 1;
      dilated[idx + bw] = 1;
      dilated[idx + bw + 1] = 1;
    }
  }

  const stride = bw + 1;
  const integral = new Uint32Array((bw + 1) * (bh + 1));
  for (let y = 1; y <= bh; y += 1) {
    let rowSum = 0;
    for (let x = 1; x <= bw; x += 1) {
      rowSum += dilated[(y - 1) * bw + (x - 1)];
      integral[y * stride + x] = integral[(y - 1) * stride + x] + rowSum;
    }
  }
  state.plan.analysis.integral = integral;
  state.plan.analysis.ready = true;
}

function rectConflictsPlan(rect) {
  const ana = state.plan.analysis;
  if (!ana.ready || !ana.integral) return false;
  const bw = ana.width;
  const bh = ana.height;
  const stride = bw + 1;
  const x1 = clamp(Math.floor(rect.x), 0, bw - 1);
  const y1 = clamp(Math.floor(rect.y), 0, bh - 1);
  const x2 = clamp(Math.ceil(rect.x + rect.w), 1, bw);
  const y2 = clamp(Math.ceil(rect.y + rect.h), 1, bh);
  if (x2 <= x1 || y2 <= y1) return false;

  const area = (x2 - x1) * (y2 - y1);
  const dark = sumFromIntegral(ana.integral, stride, x1, y1, x2, y2);
  const darkRatio = dark / Math.max(1, area);
  if (darkRatio > ana.darkRatioLimit) return true;

  // 邊框偵測，避免穿牆（內部文字造成誤判）
  const edge = Math.max(2, Math.floor(Math.min(rect.w, rect.h) * 0.15));
  const topDark = sumFromIntegral(ana.integral, stride, x1, y1, x2, Math.min(y1 + edge, y2));
  const bottomDark = sumFromIntegral(ana.integral, stride, x1, Math.max(y2 - edge, y1), x2, y2);
  const leftDark = sumFromIntegral(ana.integral, stride, x1, y1, Math.min(x1 + edge, x2), y2);
  const rightDark = sumFromIntegral(ana.integral, stride, Math.max(x2 - edge, x1), y1, x2, y2);
  const edgeArea = Math.max(1, edge * (x2 - x1));
  const sideArea = Math.max(1, edge * (y2 - y1));
  if (topDark / edgeArea > ana.borderDarkRatioLimit) return true;
  if (bottomDark / edgeArea > ana.borderDarkRatioLimit) return true;
  if (leftDark / sideArea > ana.borderDarkRatioLimit) return true;
  if (rightDark / sideArea > ana.borderDarkRatioLimit) return true;
  return false;
}

function isBlockedByPlanArea(rect) {
  const ana = state.plan.analysis;
  if (!ana.ready || !ana.integral) return false;
  const bw = ana.width;
  const bh = ana.height;
  const stride = bw + 1;
  const x1 = clamp(Math.floor(rect.x), 0, bw - 1);
  const y1 = clamp(Math.floor(rect.y), 0, bh - 1);
  const x2 = clamp(Math.ceil(rect.x + rect.w), 1, bw);
  const y2 = clamp(Math.ceil(rect.y + rect.h), 1, bh);
  if (x2 <= x1 || y2 <= y1) return false;
  const area = (x2 - x1) * (y2 - y1);
  const dark = sumFromIntegral(ana.integral, stride, x1, y1, x2, y2);
  return dark / Math.max(1, area) > 0.22;
}

function autoDetectFlowFromPlan() {
  const w = getWorkingBounds();
  if (!state.plan.analysis.ready) return false;
  const cell = 10;
  const cols = Math.max(10, Math.floor(w.w / cell));
  const rows = Math.max(10, Math.floor(w.h / cell));
  const blocked = Array.from({ length: rows }, () => Array(cols).fill(false));

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const rect = {
        x: w.x + c * cell,
        y: w.y + r * cell,
        w: cell,
        h: cell,
      };
      blocked[r][c] = isBlockedByPlanArea(rect);
    }
  }

  function pickEdgeNode(rowIndex) {
    let best = null;
    const center = cols / 2;
    for (let c = 0; c < cols; c += 1) {
      if (blocked[rowIndex][c]) continue;
      const score = -Math.abs(c - center);
      if (!best || score > best.score) best = { r: rowIndex, c, score };
    }
    return best;
  }

  const start = pickEdgeNode(0);
  const goal = pickEdgeNode(rows - 1);
  if (!start || !goal) return false;

  const key = (r, c) => `${r},${c}`;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const queue = [start];
  const visited = new Set([key(start.r, start.c)]);
  const prev = new Map();

  while (queue.length) {
    const cur = queue.shift();
    if (cur.r === goal.r && cur.c === goal.c) break;
    dirs.forEach(([dr, dc]) => {
      const nr = cur.r + dr;
      const nc = cur.c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) return;
      if (blocked[nr][nc]) return;
      const k = key(nr, nc);
      if (visited.has(k)) return;
      visited.add(k);
      prev.set(k, cur);
      queue.push({ r: nr, c: nc });
    });
  }

  const goalKey = key(goal.r, goal.c);
  if (!visited.has(goalKey)) return false;

  const cells = [];
  let cur = goal;
  while (cur) {
    cells.push(cur);
    if (cur.r === start.r && cur.c === start.c) break;
    cur = prev.get(key(cur.r, cur.c));
  }
  cells.reverse();

  // 簡化折線（移除共線節點）
  const simplified = [];
  for (let i = 0; i < cells.length; i += 1) {
    const p = cells[i];
    if (i === 0 || i === cells.length - 1) {
      simplified.push(p);
      continue;
    }
    const a = cells[i - 1];
    const b = cells[i + 1];
    const v1r = p.r - a.r;
    const v1c = p.c - a.c;
    const v2r = b.r - p.r;
    const v2c = b.c - p.c;
    if (v1r === v2r && v1c === v2c) continue;
    simplified.push(p);
  }

  state.flow.autoPoints = simplified.map((p) => ({
    x: w.x + p.c * cell + cell / 2,
    y: w.y + p.r * cell + cell / 2,
  }));
  return state.flow.autoPoints.length >= 2;
}

function getSelectedItems() {
  return state.items.filter((item) => isItemSelected(item.id));
}

function getGroupMemberIds(targetGroupId) {
  if (!targetGroupId) return [];
  return state.items.filter((item) => item.groupId === targetGroupId).map((item) => item.id);
}

function makeGroupFromSelection() {
  const items = getSelectedItems();
  if (items.length < 2) {
    alert("至少選取 2 個物件才能組成群組");
    return;
  }
  const gid = groupId();
  items.forEach((item) => {
    item.groupId = gid;
  });
  renderItems();
}

function ungroupSelection() {
  const selected = getSelectedItems();
  if (!selected.length) {
    alert("請先選取要取消群組的物件");
    return;
  }
  const groupIds = [...new Set(selected.map((item) => item.groupId).filter(Boolean))];
  if (!groupIds.length) {
    alert("目前選取物件沒有群組");
    return;
  }
  state.items.forEach((item) => {
    if (groupIds.includes(item.groupId)) {
      item.groupId = "";
    }
  });
  renderItems();
}

function keepItemsInWorkingBounds() {
  const bounds = getWorkingBounds();
  state.items.forEach((item) => {
    item.x = clamp(item.x, bounds.x, bounds.x + bounds.w - item.w);
    item.y = clamp(item.y, bounds.y, bounds.y + bounds.h - item.h);
  });
}

function getGroupBounds(items) {
  if (!items.length) return null;
  const minX = Math.min(...items.map((item) => item.x));
  const minY = Math.min(...items.map((item) => item.y));
  const maxX = Math.max(...items.map((item) => item.x + item.w));
  const maxY = Math.max(...items.map((item) => item.y + item.h));
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function moveSelectedBy(requestDx, requestDy) {
  const items = getSelectedItems();
  if (!items.length) return;
  const bounds = getWorkingBounds();

  const minDx = Math.max(...items.map((item) => bounds.x - item.x));
  const maxDx = Math.min(...items.map((item) => bounds.x + bounds.w - (item.x + item.w)));
  const minDy = Math.max(...items.map((item) => bounds.y - item.y));
  const maxDy = Math.min(...items.map((item) => bounds.y + bounds.h - (item.y + item.h)));
  const dx = clamp(requestDx, minDx, maxDx);
  const dy = clamp(requestDy, minDy, maxDy);

  items.forEach((item) => {
    item.x += dx;
    item.y += dy;
  });
  renderItems();
}

function alignSelected(mode) {
  const items = getSelectedItems();
  if (!items.length) return;
  const bounds = getGroupBounds(items);
  if (!bounds) return;

  if (mode === "top") {
    items.forEach((item) => {
      item.y = bounds.y;
    });
  }
  if (mode === "bottom") {
    items.forEach((item) => {
      item.y = bounds.y + bounds.h - item.h;
    });
  }
  if (mode === "left") {
    items.forEach((item) => {
      item.x = bounds.x;
    });
  }
  if (mode === "right" || mode === "xEnd") {
    items.forEach((item) => {
      item.x = bounds.x + bounds.w - item.w;
    });
  }
  if (mode === "yCenter") {
    const centerY = bounds.y + bounds.h / 2;
    items.forEach((item) => {
      item.y = Math.round(centerY - item.h / 2);
    });
  }
  renderItems();
}

function syncMaterialInputs() {
  pxPerMeterInput.value = String(state.material.pxPerMeter);
  materialLengthInput.value = String(state.material.lengthM);
  materialDepthInput.value = String(state.material.depthM);
  aisleWidthInput.value = String(state.material.aisleWidthM);
  planHeightMeterInput.value = String(state.material.planHeightM);
  flowWidthInput.value = String(state.material.flowWidthM);
  const size = getRawMaterialSize();
  const aislePx = Math.round(state.material.aisleWidthM * state.material.pxPerMeter);
  materialHint.textContent = `目前料格：約 ${size.w} x ${size.h}px，走道：約 ${aislePx}px`;
}

function calibratePxPerMeterByPlanHeight() {
  const planHeightM = clamp(Number(planHeightMeterInput.value) || state.material.planHeightM || 65.7, 5, 300);
  state.material.planHeightM = planHeightM;
  const bounds = getWorkingBounds();
  const next = clamp(Math.round((bounds.h / planHeightM) * 10) / 10, 5, 120);
  state.material.pxPerMeter = next;
  syncMaterialInputs();
  createPalette();
  alert(`比例已校正：1m ≈ ${next}px`);
}

function autoLayoutRawMaterial() {
  if (state.flow.drawing) {
    setFlowDrawing(false);
  }
  buildPlanAnalysisMask();
  if (state.flow.points.length < 2) autoDetectFlowFromPlan();
  const baseDef = asVertical(getDefByType("raw6m"));
  if (!baseDef) return;
  const working = getWorkingBounds();
  const keepItems = state.items.filter((item) => item.type !== "raw6m");
  const blockedRects = keepItems.map((item) => ({ x: item.x, y: item.y, w: item.w, h: item.h }));
  const aislePx = Math.max(4, Math.round(state.material.aisleWidthM * state.material.pxPerMeter));
  const flowPx = Math.max(aislePx * 2, Math.round(state.material.flowWidthM * state.material.pxPerMeter));
  const flowSegments = getFlowSegments();

  const topBuffer = Math.round(working.h * 0.13);
  const bottomBuffer = Math.round(working.h * 0.06);
  const sideBuffer = Math.round(aislePx * 1.5);
  const centerAisleW = Math.max(flowPx, Math.round(baseDef.w * 2));
  const centerAisleX = Math.round(working.x + working.w / 2 - centerAisleW / 2);
  const rowStep = baseDef.h + aislePx;
  const crossEvery = 4;

  const zones = [
    { name: "left", x: working.x + sideBuffer, w: centerAisleX - (working.x + sideBuffer) - aislePx },
    { name: "right", x: centerAisleX + centerAisleW + aislePx, w: working.x + working.w - sideBuffer - (centerAisleX + centerAisleW + aislePx) },
  ].filter((z) => z.w > baseDef.w * 4);

  const innerTop = working.y + topBuffer;
  const innerBottom = working.y + working.h - bottomBuffer;
  const rows = Math.max(1, Math.floor((innerBottom - innerTop + aislePx) / rowStep));
  const candidateRects = [];

  zones.forEach((zone) => {
    const cols = Math.max(1, Math.floor((zone.w - aislePx * 2) / baseDef.w));
    if (cols < 4) return;
    for (let row = 0; row < rows; row += 1) {
      if (row > 0 && row % crossEvery === crossEvery - 1) continue;
      const y = innerTop + row * rowStep;
      if (y + baseDef.h > innerBottom) continue;
      for (let col = 0; col < cols; col += 1) {
        // 每排兩側保留轉向空間
        if (col === 0 || col === cols - 1) continue;
        const x = zone.x + aislePx + col * baseDef.w;
        const rect = { x, y, w: baseDef.w, h: baseDef.h, zone: zone.name, row };
        candidateRects.push(rect);
      }
    }
  });

  const flowAvoid = Math.round(flowPx * 0.55);
  const filtered = candidateRects.filter((rect) => {
    if (blockedRects.some((b) => rectsIntersect(rect, b))) return false;
    if (rectConflictsPlan(rect)) return false;
    if (rectConflictsFlow(rect, flowSegments, flowAvoid)) return false;
    return true;
  });

  // 只保留完整度高的排，避免碎片化
  const byRowZone = new Map();
  filtered.forEach((r) => {
    const key = `${r.zone}:${r.row}`;
    if (!byRowZone.has(key)) byRowZone.set(key, []);
    byRowZone.get(key).push(r);
  });

  const finalRects = [];
  byRowZone.forEach((arr) => {
    arr.sort((a, b) => a.x - b.x);
    const rowWidth = arr[arr.length - 1].x + arr[arr.length - 1].w - arr[0].x;
    const occupancy = (arr.length * arr[0].w) / Math.max(1, rowWidth);
    if (occupancy < 0.72) return;
    finalRects.push(...arr);
  });

  const autoItems = finalRects.map((rect, idx) => ({
    id: uid(),
    type: "raw6m",
    label: getDefByType("raw6m").label,
    w: rect.w,
    h: rect.h,
    color: getDefByType("raw6m").color,
    rotation: 90,
    customName: `料格-${idx + 1}`,
    x: rect.x,
    y: rect.y,
  }));

  if (!autoItems.length) {
    alert("AI預排完成，但目前條件下可放 0 格。請調整比例或料件尺寸。");
    return;
  }

  state.items = keepItems.concat(autoItems);
  clearSelection();
  renderItems();
  alert(`AI動線版完成：${autoItems.length} 格（左右分區 + 中央主通道）`);
}

function applyPreparedLayout() {
  if (state.flow.drawing) {
    setFlowDrawing(false);
  }
  buildPlanAnalysisMask();
  if (state.flow.points.length < 2) {
    autoDetectFlowFromPlan();
  }
  const baseDef = asVertical(getDefByType("raw6m"));
  if (!baseDef) return;
  const working = getWorkingBounds();
  const keepItems = state.items.filter((item) => item.type !== "raw6m");
  const blockedRects = keepItems.map((item) => ({ x: item.x, y: item.y, w: item.w, h: item.h }));

  const aislePx = Math.max(4, Math.round(state.material.aisleWidthM * state.material.pxPerMeter));
  const mainCorridor = Math.max(Math.round(state.material.flowWidthM * state.material.pxPerMeter), aislePx * 2);
  const sideMargin = Math.round(aislePx * 1.2);
  const topClear = Math.round(working.h * 0.1);
  const bottomClear = Math.round(working.h * 0.05);
  const crossAisleEvery = 6;

  const usableW = Math.max(40, working.w - sideMargin * 2 - mainCorridor);
  const zoneW = Math.floor(usableW / 2);
  const leftZoneX = working.x + sideMargin;
  const rightZoneX = working.x + working.w - sideMargin - zoneW;
  const rowTop = working.y + topClear;
  const rowBottom = working.y + working.h - bottomClear;
  const rowStep = baseDef.h + aislePx;
  const colStep = baseDef.w;
  const rows = Math.max(1, Math.floor((rowBottom - rowTop + aislePx) / rowStep));
  const colsPerZone = Math.max(1, Math.floor(zoneW / colStep));

  const zones = [
    { x: leftZoneX, w: zoneW },
    { x: rightZoneX, w: zoneW },
  ];

  const placed = [];
  zones.forEach((zone) => {
    for (let row = 0; row < rows; row += 1) {
      if (row > 0 && row % crossAisleEvery === crossAisleEvery - 1) continue;
      const y = rowTop + row * rowStep;
      for (let col = 0; col < colsPerZone; col += 1) {
        const x = zone.x + col * colStep;
        const rect = { x, y, w: baseDef.w, h: baseDef.h };
        if (x + rect.w > zone.x + zone.w) continue;
        if (blockedRects.some((b) => rectsIntersect(rect, b))) continue;
        if (rectConflictsPlan(rect)) continue;
        placed.push(rect);
      }
    }
  });

  const autoItems = placed.map((rect, idx) => ({
    id: uid(),
    type: baseDef.type,
    label: baseDef.label,
    w: rect.w,
    h: rect.h,
    color: baseDef.color,
    rotation: 90,
    customName: `料格-${idx + 1}`,
    x: rect.x,
    y: rect.y,
  }));

  state.items = keepItems.concat(autoItems);
  clearSelection();
  renderItems();
  alert(`已套用示範版面，共 ${autoItems.length} 格（中央保留主通道）`);
}

function createPalette() {
  palette.innerHTML = "";
  paletteData.forEach((item) => {
    const node = paletteTpl.content.firstElementChild.cloneNode(true);
    const def = asVertical(getDefByType(item.type));
    node.textContent = `${item.label} (${def.w}x${def.h})`;
    node.dataset.type = item.type;
    node.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData("palette-type", item.type);
      e.dataTransfer.effectAllowed = "copy";
    });
    palette.appendChild(node);
  });
}

function createItemFromDef(def, x, y, customName = "") {
  const placedDef = asVertical(def);
  const item = {
    id: uid(),
    type: placedDef.type,
    label: placedDef.label,
    w: placedDef.w,
    h: placedDef.h,
    color: placedDef.color,
    rotation: placedDef.rotation ?? 0,
    customName,
    x,
    y,
  };
  return item;
}

function askItemName(defaultName) {
  const input = prompt("請輸入物件名稱", defaultName);
  if (input === null) return null;
  const name = input.trim();
  return name || defaultName;
}

function rotateSelected(clockwise = true) {
  if (!state.selectedIds.length) return;
  const working = getWorkingBounds();
  state.items.forEach((item) => {
    if (!isItemSelected(item.id)) return;
    const oldW = item.w;
    item.w = item.h;
    item.h = oldW;
    const base = Number(item.rotation || 0);
    item.rotation = (base + (clockwise ? 90 : 270)) % 360;
    item.x = clamp(item.x, working.x, working.x + working.w - item.w);
    item.y = clamp(item.y, working.y, working.y + working.h - item.h);
  });
  renderItems();
}

function addCustomBlock() {
  const name = (customNameInput.value || "自訂方塊").trim() || "自訂方塊";
  const lenM = clamp(Number(customLengthInput.value) || 6, 0.2, 30);
  const widM = clamp(Number(customWidthInput.value) || 0.5, 0.1, 10);
  const color = customColorInput.value || "#ffd8a8";
  const wPx = Math.max(8, Math.round(lenM * state.material.pxPerMeter));
  const hPx = Math.max(8, Math.round(widM * state.material.pxPerMeter));

  const customDef = {
    type: "custom",
    label: name,
    w: wPx,
    h: hPx,
    color,
    defaultVertical: true,
  };
  const placedDef = asVertical(customDef);
  const working = getWorkingBounds();
  const x = clamp(
    snap(working.x + working.w / 2 - placedDef.w / 2),
    working.x,
    working.x + working.w - placedDef.w,
  );
  const y = clamp(
    snap(working.y + working.h / 2 - placedDef.h / 2),
    working.y,
    working.y + working.h - placedDef.h,
  );
  const item = createItemFromDef(customDef, x, y, name);
  state.items.push(item);
  setSelectedIds([item.id]);
  renderItems();
}

function duplicateSelectedItem() {
  const selectedItems = state.items.filter((item) => isItemSelected(item.id));
  if (!selectedItems.length) {
    alert("請先選取一個物件再複製");
    return;
  }
  const working = getWorkingBounds();
  const clones = selectedItems.map((item) => ({
    ...item,
    id: uid(),
    x: clamp(item.x + 20, working.x, working.x + working.w - item.w),
    y: clamp(item.y + 20, working.y, working.y + working.h - item.h),
    customName: item.customName || item.label,
  }));
  state.items.push(...clones);
  setSelectedIds(clones.map((item) => item.id));
  renderItems();
}

function applyPlanSettings() {
  planImage.src = state.plan.src || "";
  planImage.style.visibility = state.plan.src ? "visible" : "hidden";
  planImage.style.opacity = String(state.plan.opacity / 100);
  planOpacity.value = String(state.plan.opacity);
  gridToggle.checked = !!state.plan.showGrid;
  gridLayer.classList.toggle("hidden", !state.plan.showGrid);
  const w = getWorkingBounds();
  boardSizeText.textContent = `平面圖工作區：${w.w} x ${w.h}`;
}

function tryUseBundledPlan(showAlert = true) {
  const probe = new Image();
  probe.onload = () => {
    state.plan.src = BUNDLED_PLAN_PATH;
    applyPlanSettings();
    if (showAlert) alert("已套用內建底圖");
  };
  probe.onerror = () => {
    if (showAlert) {
      alert("找不到內建底圖，請放置檔案到 assets/2f-plan.png");
    }
  };
  probe.src = BUNDLED_PLAN_PATH;
}

function renderItems() {
  itemLayer.innerHTML = "";
  state.items.forEach((item) => {
    const el = document.createElement("div");
    el.className = "placed-item";
    el.textContent = getItemText(item);
    if (isItemSelected(item.id)) {
      el.classList.add("selected");
    }
    el.style.left = `${item.x}px`;
    el.style.top = `${item.y}px`;
    el.style.width = `${item.w}px`;
    el.style.height = `${item.h}px`;
    el.style.backgroundColor = item.color;
    el.dataset.id = item.id;

    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      if (state.calibration.active) return;
      if (e.shiftKey) return;
      e.stopPropagation();
      const groupMembers = getGroupMemberIds(item.groupId);
      const targetIds = groupMembers.length ? groupMembers : [item.id];
      const alreadySelected = targetIds.every((id) => isItemSelected(id));
      if (!alreadySelected) {
        setSelectedIds(targetIds);
      }
      state.dragId = item.id;
      state.dragStartPointerX = e.clientX;
      state.dragStartPointerY = e.clientY;
      state.dragStartPositions = state.items
        .filter((v) => isItemSelected(v.id))
        .map((v) => ({ id: v.id, x: v.x, y: v.y, w: v.w, h: v.h }));
      el.setPointerCapture(e.pointerId);
      renderItems();
    });

    el.addEventListener("dblclick", () => {
      const nextName = prompt("請輸入料格名稱", getItemText(item));
      if (nextName === null) return;
      item.customName = nextName.trim();
      renderItems();
    });

    itemLayer.appendChild(el);
  });
}

board.addEventListener("pointermove", (e) => {
  if (state.dragId) {
    const working = getWorkingBounds();
    const deltaX = snap(e.clientX - state.dragStartPointerX);
    const deltaY = snap(e.clientY - state.dragStartPointerY);
    state.dragStartPositions.forEach((start) => {
      const item = state.items.find((i) => i.id === start.id);
      if (!item) return;
      item.x = clamp(start.x + deltaX, working.x, working.x + working.w - start.w);
      item.y = clamp(start.y + deltaY, working.y, working.y + working.h - start.h);
    });
    renderItems();
    return;
  }

  if (!state.isSelecting) return;
  const point = toBoardPoint(e.clientX, e.clientY);
  const bounds = getSelectionBounds(state.selectStartX, state.selectStartY, point.x, point.y);
  updateSelectionBox(bounds);
  const ids = state.items
    .filter((item) => rectsIntersect({ x: item.x, y: item.y, w: item.w, h: item.h }, bounds))
    .map((item) => item.id);
  setSelectedIds(ids);
  renderItems();
});

function finishPointerAction() {
  state.dragId = null;
  state.dragStartPositions = [];
  if (state.isSelecting) {
    state.isSelecting = false;
    hideSelectionBox();
    renderItems();
  }
}

board.addEventListener("pointerup", finishPointerAction);
window.addEventListener("pointerup", finishPointerAction);

board.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  if (state.flow.drawing) {
    event.preventDefault();
    addFlowPoint(event.clientX, event.clientY);
    return;
  }
  if (state.calibration.active) {
    event.preventDefault();
    addCalibrationPoint(event.clientX, event.clientY);
    return;
  }
  const placed = getPlacedItemElement(event.target);
  if (placed && !event.shiftKey) return;
  const point = toBoardPoint(event.clientX, event.clientY);
  state.isSelecting = true;
  state.selectStartX = point.x;
  state.selectStartY = point.y;
  updateSelectionBox({ x: point.x, y: point.y, w: 0, h: 0 });
  clearSelection();
  renderItems();
});

board.addEventListener("dragover", (e) => {
  e.preventDefault();
  e.dataTransfer.dropEffect = "copy";
});

board.addEventListener("drop", (e) => {
  e.preventDefault();
  const type = e.dataTransfer.getData("palette-type");
  const def = getDefByType(type);
  if (!def) return;

  const rect = board.getBoundingClientRect();
  const working = getWorkingBounds();
  const x = clamp(
    snap(e.clientX - rect.left - def.w / 2),
    working.x,
    working.x + working.w - def.w,
  );
  const y = clamp(
    snap(e.clientY - rect.top - def.h / 2),
    working.y,
    working.y + working.h - def.h,
  );
  const defaultName = def.type === "raw6m" ? getNextRaw6mName() : def.label;
  const itemName = askItemName(defaultName);
  if (itemName === null) return;

  state.items.push({
    ...createItemFromDef(def, x, y, itemName),
  });
  setSelectedIds([state.items[state.items.length - 1].id]);
  renderItems();
});

pxPerMeterInput.addEventListener("change", (event) => {
  const val = Number(event.target.value);
  state.material.pxPerMeter = clamp(Number.isFinite(val) ? val : 19.3, 5, 120);
  syncMaterialInputs();
  createPalette();
});

materialLengthInput.addEventListener("change", (event) => {
  const val = Number(event.target.value);
  state.material.lengthM = clamp(Number.isFinite(val) ? val : 6, 1, 20);
  syncMaterialInputs();
  createPalette();
});

materialDepthInput.addEventListener("change", (event) => {
  const val = Number(event.target.value);
  state.material.depthM = clamp(Number.isFinite(val) ? val : 0.5, 0.3, 5);
  syncMaterialInputs();
  createPalette();
});

aisleWidthInput.addEventListener("change", (event) => {
  const val = Number(event.target.value);
  state.material.aisleWidthM = clamp(Number.isFinite(val) ? val : 0.75, 0.4, 3);
  syncMaterialInputs();
});

planHeightMeterInput.addEventListener("change", (event) => {
  const val = Number(event.target.value);
  state.material.planHeightM = clamp(Number.isFinite(val) ? val : 65.7, 5, 300);
  syncMaterialInputs();
});

flowWidthInput.addEventListener("change", (event) => {
  const val = Number(event.target.value);
  state.material.flowWidthM = clamp(Number.isFinite(val) ? val : 1.5, 0.8, 5);
  syncMaterialInputs();
});

calibrateByHeightBtn.addEventListener("click", () => {
  calibratePxPerMeterByPlanHeight();
});

calibrate600Btn.addEventListener("click", () => {
  setCalibration600Mode(!state.calibration.active);
});

drawFlowBtn.addEventListener("click", () => {
  setFlowDrawing(!state.flow.drawing);
});

clearFlowBtn.addEventListener("click", () => {
  clearFlowPath();
});

autoLayoutBtn.addEventListener("click", () => {
  const originalText = autoLayoutBtn.textContent;
  autoLayoutBtn.disabled = true;
  autoLayoutBtn.textContent = "AI計算中...";
  setTimeout(() => {
    try {
      autoLayoutRawMaterial();
    } catch (error) {
      alert(`AI預排失敗：${error instanceof Error ? error.message : "未知錯誤"}`);
      console.error(error);
    } finally {
      autoLayoutBtn.disabled = false;
      autoLayoutBtn.textContent = originalText;
    }
  }, 0);
});

applyDemoBtn.addEventListener("click", () => {
  try {
    applyPreparedLayout();
  } catch (error) {
    alert(`示範版面套用失敗：${error instanceof Error ? error.message : "未知錯誤"}`);
    console.error(error);
  }
});

addCustomBlockBtn.addEventListener("click", () => {
  addCustomBlock();
});

rotateLeftBtn.addEventListener("click", () => {
  rotateSelected(false);
});

rotateRightBtn.addEventListener("click", () => {
  rotateSelected(true);
});

moveUpBtn.addEventListener("click", () => {
  alignSelected("top");
});

moveDownBtn.addEventListener("click", () => {
  alignSelected("bottom");
});

moveLeftBtn.addEventListener("click", () => {
  alignSelected("left");
});

moveRightBtn.addEventListener("click", () => {
  alignSelected("right");
});

alignXEndBtn.addEventListener("click", () => {
  alignSelected("xEnd");
});

alignYCenterBtn.addEventListener("click", () => {
  alignSelected("yCenter");
});

groupBtn.addEventListener("click", () => {
  makeGroupFromSelection();
});

ungroupBtn.addEventListener("click", () => {
  ungroupSelection();
});

duplicateBtn.addEventListener("click", () => {
  duplicateSelectedItem();
});

planInput.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    state.plan.src = typeof reader.result === "string" ? reader.result : "";
    applyPlanSettings();
    buildPlanAnalysisMask();
    keepItemsInWorkingBounds();
    renderItems();
  };
  reader.readAsDataURL(file);
});

planOpacity.addEventListener("input", (event) => {
  state.plan.opacity = Number(event.target.value);
  applyPlanSettings();
});

gridToggle.addEventListener("change", (event) => {
  state.plan.showGrid = event.target.checked;
  applyPlanSettings();
});

removePlanBtn.addEventListener("click", () => {
  state.plan.src = "";
  applyPlanSettings();
  buildPlanAnalysisMask();
  keepItemsInWorkingBounds();
  renderItems();
});

useBundledPlanBtn.addEventListener("click", () => {
  tryUseBundledPlan(true);
});

saveBtn.addEventListener("click", () => {
  try {
    localStorage.setItem(
      "factory-layout-v2",
      JSON.stringify({
        items: state.items,
        plan: {
          opacity: state.plan.opacity,
          showGrid: state.plan.showGrid,
          src: state.plan.src,
        },
        material: {
          pxPerMeter: state.material.pxPerMeter,
          lengthM: state.material.lengthM,
          depthM: state.material.depthM,
          aisleWidthM: state.material.aisleWidthM,
          planHeightM: state.material.planHeightM,
          flowWidthM: state.material.flowWidthM,
        },
        flow: {
          points: state.flow.points,
        },
      }),
    );
    alert("已儲存版面與底圖設定");
  } catch {
    alert("儲存失敗，可能因底圖檔案太大。可降低圖片尺寸再試一次。");
  }
});

function getLayoutPayload() {
  return {
    items: state.items,
    plan: {
      opacity: state.plan.opacity,
      showGrid: state.plan.showGrid,
      src: state.plan.src,
    },
    material: {
      pxPerMeter: state.material.pxPerMeter,
      lengthM: state.material.lengthM,
      depthM: state.material.depthM,
      aisleWidthM: state.material.aisleWidthM,
      planHeightM: state.material.planHeightM,
      flowWidthM: state.material.flowWidthM,
    },
    flow: {
      points: state.flow.points,
    },
  };
}

function applyLayoutPayload(parsed, showAlert = true) {
  if (Array.isArray(parsed.items)) {
    state.items = parsed.items;
  }
  if (parsed.plan && typeof parsed.plan === "object") {
    state.plan.opacity = Number(parsed.plan.opacity ?? 78);
    state.plan.showGrid = Boolean(parsed.plan.showGrid ?? true);
    state.plan.src = typeof parsed.plan.src === "string" ? parsed.plan.src : "";
  }
  if (parsed.material && typeof parsed.material === "object") {
    state.material.pxPerMeter = clamp(Number(parsed.material.pxPerMeter ?? 19.3), 5, 120);
    state.material.lengthM = clamp(Number(parsed.material.lengthM ?? 6), 1, 20);
    state.material.depthM = clamp(Number(parsed.material.depthM ?? 0.5), 0.3, 5);
    state.material.aisleWidthM = clamp(Number(parsed.material.aisleWidthM ?? 0.75), 0.4, 3);
    state.material.planHeightM = clamp(Number(parsed.material.planHeightM ?? 65.7), 5, 300);
    state.material.flowWidthM = clamp(Number(parsed.material.flowWidthM ?? 1.5), 0.8, 5);
  }
  if (parsed.flow && Array.isArray(parsed.flow.points)) {
    state.flow.points = parsed.flow.points
      .filter((p) => Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)))
      .map((p) => ({ x: Number(p.x), y: Number(p.y) }));
  }
  applyPlanSettings();
  buildPlanAnalysisMask();
  syncMaterialInputs();
  renderFlowPath();
  updateFlowStatus();
  createPalette();
  clearSelection();
  keepItemsInWorkingBounds();
  renderItems();
  if (showAlert) alert("已載入版面");
}

function loadLayoutFromStorage(showAlert = true) {
  const raw = localStorage.getItem("factory-layout-v2");
  if (!raw) {
    if (showAlert) alert("找不到已儲存版面");
    return;
  }
  try {
    const parsed = JSON.parse(raw);
    applyLayoutPayload(parsed, false);
    if (showAlert) alert("已載入版面與底圖設定");
  } catch {
    if (showAlert) alert("載入失敗，資料格式錯誤");
  }
}

loadBtn.addEventListener("click", () => {
  loadLayoutFromStorage(true);
});

exportBtn.addEventListener("click", () => {
  const payload = getLayoutPayload();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  a.href = url;
  a.download = `factory-layout-${stamp}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

importBtn.addEventListener("click", () => {
  importFileInput.value = "";
  importFileInput.click();
});

importFileInput.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || "{}"));
      applyLayoutPayload(parsed, true);
    } catch {
      alert("匯入失敗，JSON 格式錯誤");
    }
  };
  reader.readAsText(file, "utf-8");
});

clearBtn.addEventListener("click", () => {
  if (!confirm("確定要清空平面圖上的所有物件？")) return;
  state.items = [];
  clearSelection();
  renderItems();
});

window.addEventListener("keydown", (event) => {
  if (document.activeElement && ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
  if (event.key === "Delete" || event.key === "Backspace") {
    if (!state.selectedIds.length) return;
    event.preventDefault();
    state.items = state.items.filter((item) => !isItemSelected(item.id));
    clearSelection();
    renderItems();
  }
  if (event.key.toLowerCase() === "r") {
    event.preventDefault();
    rotateSelected(!event.shiftKey);
  }
});

window.addEventListener("resize", () => {
  applyPlanSettings();
  buildPlanAnalysisMask();
  keepItemsInWorkingBounds();
  renderItems();
});

planImage.addEventListener("load", () => {
  applyPlanSettings();
  buildPlanAnalysisMask();
  keepItemsInWorkingBounds();
  renderItems();
});

createPalette();
applyPlanSettings();
buildPlanAnalysisMask();
syncMaterialInputs();
setCalibration600Mode(false);
setFlowDrawing(false);
renderFlowPath();
loadLayoutFromStorage(false);
if (!state.plan.src) {
  tryUseBundledPlan(false);
}
renderItems();
