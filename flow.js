const lanes = [
  { id: "wangyuan", label: "王媛", detail: "求学、家庭与校园" },
  { id: "family", label: "父母 / 家庭", detail: "等待、牵挂与期待" },
  { id: "wangwei", label: "王伟", detail: "音乐、参军与选择" },
  { id: "friends", label: "同学 / 朋友", detail: "从外部看见他们" },
  { id: "signature", label: "花体署名人", detail: "身份尚待确认" },
  { id: "other", label: "其他文字", detail: "笔记、残片与待确认资料" },
];

const yearOrder = ["1992", "1993", "1994", "1995", "1996", "unknown"];
const nodeStep = 92;
let years = [];
let flowNodes = [];
let mapHeight = 1810;

const kindLabels = {
  letter: "信件",
  note: "便条 / 笔记",
  fragment: "文字残片",
  artifact: "相关资料",
  manuscript: "手稿 / 自述",
  missing: "缺失资料",
  uncertain: "待确认线索",
};

const clueNodes = [
  {
    id: "MISSING_COMPLAINT",
    lane: "wangwei",
    toLane: "signature",
    kind: "missing",
    year: "1996",
    sortDate: "1996-03-16",
    from: "王伟",
    to: "花体署名人",
    date: "1996.03 之前",
    title: "一封未保存的诉苦信",
    text: "原件没有出现在档案中。我们只知道 L026 用 11 页篇幅回应了它，其中可能谈到部队处境、挫折、朋友关系和孤独。",
    hint: "空心节点来自其他信件中的引用，不代表系统复原了原文。",
  },
  {
    id: "UNKNOWN_SIGNATURE",
    lane: "signature",
    kind: "uncertain",
    year: "unknown",
    sortDate: "9999-12-31",
    about: "花体署名人",
    date: "待复核",
    title: "这些花体署名属于同一个人吗？",
    text: "L014、L016、L020、L022、L025、L026 等信件在署名形式、称谓和话题上接近，但目前仍需要笔迹与原件复核。",
    hint: "不确定性不会阻塞主线；它作为一条可继续探索的旁支保留。",
  },
];

function buildFlowModel() {
  const laneIds = new Set(lanes.map((lane) => lane.id));
  const archiveNodes = state.archive.letters.map((letter) => {
    const relation = letter.relation ?? {};
    const normalizedDate = relation.date ?? letter.normalizedDate;
    const year = /^199[2-6]/.test(normalizedDate ?? "") ? normalizedDate.slice(0, 4) : "unknown";
    return {
      id: letter.id,
      lane: laneIds.has(relation.lane) ? relation.lane : "other",
      toLane: laneIds.has(relation.toLane) ? relation.toLane : null,
      from: relation.fromLabel,
      to: relation.toLabel,
      about: relation.aboutLabel,
      kind: relation.kind ?? "letter",
      date: relation.dateLabel ?? (normalizedDate ? normalizedDate.replaceAll("-", ".") : "时间待定"),
      sortDate: normalizedDate ?? "9999-12-31",
      year,
      title: letter.title,
    };
  });
  const nodes = [...archiveNodes, ...clueNodes];
  years = [];
  let cursor = 50;

  for (const year of yearOrder) {
    const nodesInYear = nodes
      .filter((node) => node.year === year)
      .sort((a, b) => a.sortDate.localeCompare(b.sortDate) || a.id.localeCompare(b.id, undefined, { numeric: true }));
    const bandHeight = Math.max(180, 58 + nodesInYear.length * nodeStep);
    years.push({ label: year === "unknown" ? "时间待定" : year, top: cursor });
    nodesInYear.forEach((node, index) => {
      node.top = cursor + 42 + index * nodeStep;
    });
    cursor += bandHeight;
  }

  flowNodes = nodes;
  mapHeight = cursor + 26;
}

const state = {
  archive: null,
  selectedNodeId: null,
  hoveredNodeId: null,
  focusLane: null,
  letterIndex: 0,
  pageIndex: 0,
  tab: "transcript",
  scale: 1,
  translateX: 0,
  translateY: 0,
  flowScrollTop: 0,
};

const elements = {
  loading: document.querySelector("#loadingState"),
  flowView: document.querySelector("#flowView"),
  readerView: document.querySelector("#readerView"),
  laneHeaders: document.querySelector("#laneHeaders"),
  laneColumns: document.querySelector("#laneColumns"),
  yearMarkers: document.querySelector("#yearMarkers"),
  mapCanvas: document.querySelector("#mapCanvas"),
  connectorLayer: document.querySelector("#connectorLayer"),
  flowScroll: document.querySelector(".flow-scroll"),
  nodePreview: document.querySelector("#nodePreview"),
  closePreview: document.querySelector("#closePreview"),
  previewEyebrow: document.querySelector("#previewEyebrow"),
  previewTitle: document.querySelector("#previewTitle"),
  previewMeta: document.querySelector("#previewMeta"),
  previewText: document.querySelector("#previewText"),
  previewHint: document.querySelector("#previewHint"),
  openDocument: document.querySelector("#openDocument"),
  showAllLanes: document.querySelector("#showAllLanes"),
  homeButton: document.querySelector("#homeButton"),
  backToMap: document.querySelector("#backToMap"),
  letterTitle: document.querySelector("#letterTitle"),
  letterEyebrow: document.querySelector("#letterEyebrow"),
  letterMeta: document.querySelector("#letterMeta"),
  pageImage: document.querySelector("#pageImage"),
  pageStatus: document.querySelector("#pageStatus"),
  imageStage: document.querySelector("#imageStage"),
  thumbnailList: document.querySelector("#thumbnailList"),
  textContent: document.querySelector("#textContent"),
  prevPage: document.querySelector("#prevPage"),
  nextPage: document.querySelector("#nextPage"),
  zoomIn: document.querySelector("#zoomIn"),
  zoomOut: document.querySelector("#zoomOut"),
  zoomReset: document.querySelector("#zoomReset"),
  tabs: [...document.querySelectorAll("[data-tab]")],
  searchButton: document.querySelector("#searchButton"),
  searchDialog: document.querySelector("#searchDialog"),
  searchInput: document.querySelector("#searchInput"),
  searchResults: document.querySelector("#searchResults"),
};

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function plainText(value = "") {
  return value
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^[-*]\s+/gm, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/[*_|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function inlineMarkdown(value) {
  return escapeHtml(value)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)]\(([^)]+)\)/g, "$1");
}

function markdownToHtml(markdown = "") {
  if (!markdown.trim()) return '<p class="empty-state">当前没有记录。</p>';
  const lines = markdown.split(/\r?\n/);
  let html = "";
  let inList = false;
  let inQuote = false;
  let paragraph = [];
  const flushParagraph = () => {
    if (!paragraph.length) return;
    html += `<p>${inlineMarkdown(paragraph.join(" "))}</p>`;
    paragraph = [];
  };
  const closeList = () => {
    if (inList) html += "</ul>";
    inList = false;
  };
  const closeQuote = () => {
    if (inQuote) html += "</blockquote>";
    inQuote = false;
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (!line.trim()) {
      flushParagraph(); closeList(); closeQuote();
      continue;
    }
    if (line.startsWith("### ")) {
      flushParagraph(); closeList(); closeQuote();
      html += `<h3>${inlineMarkdown(line.slice(4))}</h3>`;
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      flushParagraph(); closeQuote();
      if (!inList) html += "<ul>";
      inList = true;
      html += `<li>${inlineMarkdown(line.replace(/^[-*]\s+/, ""))}</li>`;
      continue;
    }
    if (line.startsWith(">")) {
      flushParagraph(); closeList();
      if (!inQuote) html += "<blockquote>";
      inQuote = true;
      const quote = line.replace(/^>\s?/, "");
      if (quote) html += `<p>${inlineMarkdown(quote)}</p>`;
      continue;
    }
    closeList(); closeQuote();
    paragraph.push(line);
  }
  flushParagraph(); closeList(); closeQuote();
  return html;
}

function getLetter(id) {
  return state.archive.letters.find((letter) => letter.id === id);
}

function currentLetter() {
  return state.archive.letters[state.letterIndex];
}

function currentPage() {
  return currentLetter().pages[state.pageIndex];
}

function shortDate(value = "") {
  const match = value.match(/(199\d)[年-](\d{1,2})[月-](\d{1,2})/);
  if (match) return `${match[1]}.${match[2].padStart(2, "0")}.${match[3].padStart(2, "0")}`;
  const year = value.match(/199\d/)?.[0];
  return year ? value.slice(value.indexOf(year), value.indexOf(year) + 16) : value.slice(0, 16);
}

function nodeData(node) {
  const letter = getLetter(node.id);
  return {
    ...node,
    date: node.date ?? shortDate(letter?.date ?? ""),
    title: node.title ?? letter?.title ?? node.id,
    text: node.text ?? plainText(letter?.summary ?? ""),
    kind: node.kind ?? letter?.relation?.kind ?? "letter",
    letter,
  };
}

function displayNodeTitle(title = "") {
  return title.replace(/^(?:王伟|子伟|伟|王媛|媛|致王伟|致王媛|姐致弟弟|媛致弟弟|妈妈、姐姐|爸妈、姐姐们)[:：]\s*/, "");
}

function routeMarkup(data) {
  if (data.about) return `<span class="node-route node-route-about">关于 <b>${escapeHtml(data.about)}</b></span>`;
  if (!data.from || !data.to) {
    const source = data.from && data.from !== "未记录" ? ` · ${escapeHtml(data.from)}` : "";
    return `<span class="node-route node-route-about"><b>${escapeHtml(kindLabels[data.kind] ?? "文字资料")}</b>${source}</span>`;
  }
  const arrow = data.kind === "missing" ? "⇢" : "→";
  return `<span class="node-route"><b>${escapeHtml(data.from)}</b><em>${arrow}</em><b>${escapeHtml(data.to)}</b></span>`;
}

function renderFlow() {
  elements.mapCanvas.style.height = `${mapHeight}px`;
  elements.laneHeaders.innerHTML = `
    <div class="lane-corner">写信人<br />↓ 时间</div>
    ${lanes.map((lane) => `
      <button class="lane-header" type="button" data-focus-lane="${lane.id}" aria-pressed="${state.focusLane === lane.id}">
        <strong>${lane.label}</strong>
        <small>${lane.detail}</small>
      </button>
    `).join("")}
  `;
  elements.yearMarkers.innerHTML = years.map((year) => `
    <div class="year-marker" style="top:${year.top}px"><span>${year.label}</span></div>
  `).join("");
  elements.laneColumns.innerHTML = `
    <div class="time-spacer"></div>
    ${lanes.map((lane) => `
      <div class="lane-column ${state.focusLane && state.focusLane !== lane.id ? "is-dimmed" : ""}" data-lane-column="${lane.id}">
        ${flowNodes.filter((node) => node.lane === lane.id).map((node) => {
          const data = nodeData(node);
          const dimmed = state.focusLane && state.focusLane !== node.lane && state.focusLane !== node.toLane;
          return `
            <button class="flow-node ${state.selectedNodeId === node.id ? "is-selected" : ""} ${dimmed ? "is-dimmed" : ""}"
              type="button" data-node-id="${node.id}" data-kind="${data.kind}" style="top:${node.top}px">
              <span class="node-date">${escapeHtml(data.date || "日期待定")}</span>
              ${routeMarkup(data)}
              <span class="node-title">${escapeHtml(displayNodeTitle(data.title))}</span>
              <span class="node-meta">${data.letter ? `${kindLabels[data.kind] ?? "文字资料"} · ${data.letter.pages.length} 页` : "档案旁支"}</span>
            </button>
          `;
        }).join("")}
      </div>
    `).join("")}
  `;

  elements.laneHeaders.querySelectorAll("[data-focus-lane]").forEach((button) => {
    button.addEventListener("click", () => focusLane(button.dataset.focusLane));
  });
  elements.laneColumns.querySelectorAll("[data-node-id]").forEach((button) => {
    button.addEventListener("click", () => selectNode(button.dataset.nodeId));
    button.addEventListener("mouseenter", () => setHoveredNode(button.dataset.nodeId));
    button.addEventListener("mouseleave", () => setHoveredNode(null));
    button.addEventListener("focus", () => setHoveredNode(button.dataset.nodeId));
    button.addEventListener("blur", () => setHoveredNode(null));
  });
  elements.showAllLanes.classList.toggle("is-hidden", !state.focusLane);
  requestAnimationFrame(() => {
    updateRelationshipHighlight();
    drawConnections();
  });
}

function focusLane(laneId) {
  state.focusLane = state.focusLane === laneId ? null : laneId;
  renderFlow();
}

function relationshipNode() {
  const id = state.selectedNodeId ?? state.hoveredNodeId;
  return flowNodes.find((node) => node.id === id);
}

function updateRelationshipHighlight() {
  elements.laneHeaders.querySelectorAll(".is-relationship-target").forEach((item) => item.classList.remove("is-relationship-target"));
  elements.laneColumns.querySelectorAll(".is-relationship-target").forEach((item) => item.classList.remove("is-relationship-target"));
  const node = relationshipNode();
  if (!node?.toLane) return;
  elements.laneHeaders.querySelector(`[data-focus-lane="${node.toLane}"]`)?.classList.add("is-relationship-target");
  elements.laneColumns.querySelector(`[data-lane-column="${node.toLane}"]`)?.classList.add("is-relationship-target");
}

function setHoveredNode(id) {
  state.hoveredNodeId = id;
  updateRelationshipHighlight();
  drawConnections();
}

function drawConnections() {
  const canvasRect = elements.mapCanvas.getBoundingClientRect();
  elements.connectorLayer.setAttribute("viewBox", `0 0 ${canvasRect.width} ${canvasRect.height}`);
  const paths = [`
    <defs>
      <marker id="flow-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 Z" fill="rgba(94,74,49,.5)" /></marker>
      <marker id="flow-arrow-active" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 Z" fill="#9d3f2d" /></marker>
    </defs>
  `];
  const dots = [];
  const visibleNodeId = state.selectedNodeId ?? state.hoveredNodeId;
  for (const node of flowNodes.filter((item) => item.toLane)) {
    const nodeElement = elements.mapCanvas.querySelector(`[data-node-id="${node.id}"]`);
    const targetLane = elements.mapCanvas.querySelector(`[data-lane-column="${node.toLane}"]`);
    if (!nodeElement || !targetLane) continue;
    const nodeRect = nodeElement.getBoundingClientRect();
    const laneRect = targetLane.getBoundingClientRect();
    const x1 = nodeRect.left + nodeRect.width / 2 - canvasRect.left;
    const y1 = nodeRect.top + nodeRect.height / 2 - canvasRect.top;
    const x2 = laneRect.left + laneRect.width / 2 - canvasRect.left;
    const curve = Math.max(24, Math.abs(x2 - x1) * 0.44);
    const c1 = x1 + Math.sign(x2 - x1) * curve;
    const c2 = x2 - Math.sign(x2 - x1) * curve;
    const dimmed = state.focusLane && state.focusLane !== node.lane && state.focusLane !== node.toLane;
    const active = state.selectedNodeId === node.id;
    const visible = visibleNodeId === node.id;
    const classes = ["connector-line", node.kind === "missing" ? "is-missing" : "", dimmed ? "is-dimmed" : "", visible ? "is-visible" : "", active ? "is-active" : ""].filter(Boolean).join(" ");
    const marker = active ? "flow-arrow-active" : "flow-arrow";
    paths.push(`<path class="${classes}" data-connector-id="${node.id}" marker-end="url(#${marker})" d="M ${x1} ${y1} C ${c1} ${y1}, ${c2} ${y1}, ${x2} ${y1}" />`);
    if (visible) dots.push(`<circle class="connector-dot ${active ? "is-active" : ""}" cx="${x1}" cy="${y1}" r="3.2" />`);
  }
  elements.connectorLayer.innerHTML = `${paths.join("")}${dots.join("")}`;
}

function selectNode(id) {
  state.selectedNodeId = id;
  const data = nodeData(flowNodes.find((node) => node.id === id));
  const lane = lanes.find((item) => item.id === data.lane);
  elements.previewEyebrow.textContent = `${data.date || "日期待定"} · ${lane?.label ?? "档案旁支"}`;
  elements.previewTitle.textContent = data.title;
  elements.previewMeta.innerHTML = data.about
    ? `<div class="preview-route"><span>资料</span><b>关于</b><span>${escapeHtml(data.about)}</span></div>${data.letter ? `<small>${data.letter.pages.length} 页原件</small>` : ""}`
    : data.from && data.to
      ? `<div class="preview-route"><span>${escapeHtml(data.from)}</span><b>${data.kind === "missing" ? "可能写给" : "写给"}</b><span>${escapeHtml(data.to)}</span></div>${data.letter ? `<small>${kindLabels[data.kind] ?? "文字资料"} · ${data.letter.pages.length} 页原件</small>` : '<small>原件未发现</small>'}`
      : `<div class="preview-route"><span>${escapeHtml(data.from ?? "未署名")}</span><b>${escapeHtml(kindLabels[data.kind] ?? "文字资料")}</b><span>未指定收信人</span></div>${data.letter ? `<small>${data.letter.pages.length} 页原件</small>` : ""}`;
  const text = data.text || "当前只有节点信息，尚未形成内容摘要。";
  elements.previewText.textContent = text.length > 260 ? `${text.slice(0, 260)}……` : text;
  elements.previewHint.textContent = data.hint ?? (data.kind === "letter"
    ? "完整转录、原件和校勘都在档案阅读器中。"
    : "这不是一封正式信件，因此不补造收发关系；它作为人物经历旁边的一份文字材料保留。");
  elements.openDocument.classList.toggle("is-hidden", !data.letter);
  elements.nodePreview.classList.add("is-open");
  elements.nodePreview.setAttribute("aria-hidden", "false");
  renderFlow();
}

function closePreview() {
  state.selectedNodeId = null;
  state.hoveredNodeId = null;
  elements.nodePreview.classList.remove("is-open");
  elements.nodePreview.setAttribute("aria-hidden", "true");
  renderFlow();
}

function renderReaderHeader() {
  const letter = currentLetter();
  elements.letterEyebrow.textContent = `${letter.id} · ${letter.type}`;
  elements.letterTitle.textContent = letter.title;
  elements.letterMeta.innerHTML = [
    ["日期", letter.date],
    ["写信", letter.sender],
    ["收信", letter.recipient],
    ["状态", `${letter.pages.filter((page) => page.hasTranscript).length}/${letter.pages.length} 页有转录`],
  ].map(([label, value]) => `<span data-label="${label}">${escapeHtml(value)}</span>`).join("");
}

function applyImageTransform() {
  elements.pageImage.style.setProperty("--scale", state.scale);
  elements.pageImage.style.setProperty("--tx", `${state.translateX ?? 0}px`);
  elements.pageImage.style.setProperty("--ty", `${state.translateY ?? 0}px`);
}

function resetImageTransform() {
  state.scale = 1;
  state.translateX = 0;
  state.translateY = 0;
  applyImageTransform();
}

function renderImage() {
  const letter = currentLetter();
  const page = currentPage();
  elements.pageImage.src = page.image;
  elements.pageImage.alt = `${letter.id} 原件第 ${page.index} 页`;
  elements.pageStatus.textContent = `${page.index} / ${letter.pages.length}${page.hasTranscript ? " · 已转录" : " · 待转录"}`;
  elements.prevPage.disabled = state.pageIndex === 0;
  elements.nextPage.disabled = state.pageIndex === letter.pages.length - 1;
  resetImageTransform();
  elements.thumbnailList.innerHTML = letter.pages.map((item, index) => `
    <button class="thumbnail ${item.hasTranscript ? "is-transcribed" : ""}" type="button" data-page-index="${index}" aria-current="${index === state.pageIndex}" aria-label="查看第 ${item.index} 页${item.hasTranscript ? "，已有转录" : "，待转录"}">
      <img src="${item.image}" alt="" loading="lazy" />
    </button>
  `).join("");
  elements.thumbnailList.querySelectorAll("[data-page-index]").forEach((button) => {
    button.addEventListener("click", () => selectPage(Number(button.dataset.pageIndex), true));
  });
  elements.thumbnailList.querySelector('[aria-current="true"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  elements.textContent.querySelectorAll("[data-transcript-page]").forEach((section, index) => {
    section.classList.toggle("is-current", index === state.pageIndex);
  });
}

function renderTranscript() {
  const letter = currentLetter();
  elements.textContent.innerHTML = letter.pages.map((page, index) => `
    <article class="transcript-page ${index === state.pageIndex ? "is-current" : ""}" data-transcript-page="${index}">
      <div class="page-heading">
        <span>${escapeHtml(page.transcriptTitle)}</span>
        <button type="button" data-show-page="${index}">查看原件</button>
      </div>
      ${page.hasTranscript
        ? `<div class="letter-copy">${markdownToHtml(page.transcript)}</div>`
        : '<div class="untranscribed">本页原件已经归档，逐字转录尚未完成。你仍然可以在左侧放大阅读原件。</div>'}
    </article>
  `).join("");
  elements.textContent.querySelectorAll("[data-show-page]").forEach((button) => {
    button.addEventListener("click", () => selectPage(Number(button.dataset.showPage), false));
  });
}

function renderSimpleSection(title, content) {
  elements.textContent.innerHTML = `<section class="section-block"><h2>${escapeHtml(title)}</h2><div class="markdown-copy">${markdownToHtml(content)}</div></section>`;
}

function renderArchive() {
  const letter = currentLetter();
  const omitted = ["内容摘要", "原文转录", "校勘说明", "待复核点"];
  const sections = letter.sections.filter((section) => !omitted.some((title) => section.title.startsWith(title)));
  elements.textContent.innerHTML = sections.map((section) => `
    <section class="section-block"><h2>${escapeHtml(section.title)}</h2><div class="markdown-copy">${markdownToHtml(section.content)}</div></section>
  `).join("");
}

function renderText() {
  const letter = currentLetter();
  if (state.tab === "transcript") renderTranscript();
  if (state.tab === "summary") renderSimpleSection("内容摘要", letter.summary);
  if (state.tab === "notes") renderSimpleSection("校勘与待复核", letter.notes);
  if (state.tab === "archive") renderArchive();
  elements.textContent.scrollTop = 0;
}

function renderReader() {
  renderReaderHeader();
  renderImage();
  elements.tabs.forEach((tab) => tab.setAttribute("aria-selected", String(tab.dataset.tab === state.tab)));
  renderText();
}

function selectPage(index, scrollTranscript) {
  state.pageIndex = Math.max(0, Math.min(index, currentLetter().pages.length - 1));
  renderImage();
  if (scrollTranscript && state.tab === "transcript") {
    const target = elements.textContent.querySelector(`[data-transcript-page="${state.pageIndex}"]`);
    if (target) elements.textContent.scrollTop = Math.max(0, target.offsetTop - elements.textContent.offsetTop - 16);
  }
}

function openReader(letterId) {
  const index = state.archive.letters.findIndex((letter) => letter.id === letterId);
  if (index < 0) return;
  state.flowScrollTop = window.scrollY;
  state.letterIndex = index;
  state.pageIndex = 0;
  state.tab = "transcript";
  closePreview();
  elements.flowView.classList.add("is-hidden");
  elements.readerView.classList.remove("is-hidden");
  elements.showAllLanes.classList.add("is-hidden");
  renderReader();
  window.scrollTo({ top: 0, behavior: "auto" });
  history.replaceState(null, "", `#${letterId}`);
}

function showFlow() {
  elements.readerView.classList.add("is-hidden");
  elements.flowView.classList.remove("is-hidden");
  elements.showAllLanes.classList.toggle("is-hidden", !state.focusLane);
  history.replaceState(null, "", location.pathname);
  requestAnimationFrame(() => {
    window.scrollTo({ top: state.flowScrollTop, behavior: "auto" });
    drawConnections();
  });
}

function excerpt(text, query) {
  const normalized = plainText(text);
  const index = normalized.toLowerCase().indexOf(query.toLowerCase());
  const start = Math.max(0, index - 45);
  const end = Math.min(normalized.length, index + query.length + 72);
  return `${start > 0 ? "…" : ""}${normalized.slice(start, end)}${end < normalized.length ? "…" : ""}`;
}

function highlight(text, query) {
  const safe = escapeHtml(text);
  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return safe.replace(new RegExp(`(${escapedQuery})`, "ig"), "<mark>$1</mark>");
}

function search(query) {
  const trimmed = query.trim();
  if (!trimmed) {
    elements.searchResults.innerHTML = '<p class="empty-state">输入文字后，将在现有转录、摘要、校勘和档案信息中搜索。</p>';
    return;
  }
  const results = [];
  for (const letter of state.archive.letters) {
    const sources = [
      ...letter.pages.filter((page) => page.transcript).map((page) => ({ kind: `第 ${page.index} 页转录`, text: page.transcript, pageIndex: page.index - 1 })),
      { kind: "内容摘要", text: letter.summary },
      { kind: "校勘", text: letter.notes },
      ...letter.sections.map((section) => ({ kind: section.title, text: section.content })),
    ];
    for (const source of sources) {
      if (source.text.toLowerCase().includes(trimmed.toLowerCase())) {
        results.push({ letter, source, snippet: excerpt(source.text, trimmed) });
      }
    }
  }
  elements.searchResults.innerHTML = results.length
    ? results.slice(0, 50).map((result, index) => `
      <button class="search-result" type="button" data-result-index="${index}">
        <strong>${escapeHtml(result.letter.id)} · ${escapeHtml(result.source.kind)}</strong>
        <span>${highlight(result.snippet, trimmed)}</span>
      </button>`).join("")
    : `<p class="empty-state">没有找到“${escapeHtml(trimmed)}”。</p>`;
  elements.searchResults.querySelectorAll("[data-result-index]").forEach((button) => {
    button.addEventListener("click", () => {
      const result = results[Number(button.dataset.resultIndex)];
      elements.searchDialog.close();
      openReader(result.letter.id);
      if (result.source.pageIndex !== undefined) selectPage(result.source.pageIndex, true);
    });
  });
}

elements.closePreview.addEventListener("click", closePreview);
elements.openDocument.addEventListener("click", () => {
  const node = flowNodes.find((item) => item.id === state.selectedNodeId);
  if (node && getLetter(node.id)) openReader(node.id);
});
elements.showAllLanes.addEventListener("click", () => {
  state.focusLane = null;
  renderFlow();
});
elements.homeButton.addEventListener("click", showFlow);
elements.backToMap.addEventListener("click", showFlow);
elements.tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    state.tab = tab.dataset.tab;
    elements.tabs.forEach((item) => item.setAttribute("aria-selected", String(item === tab)));
    renderText();
  });
});
elements.prevPage.addEventListener("click", () => selectPage(state.pageIndex - 1, true));
elements.nextPage.addEventListener("click", () => selectPage(state.pageIndex + 1, true));
elements.zoomIn.addEventListener("click", () => { state.scale = Math.min(3.5, state.scale + 0.25); applyImageTransform(); });
elements.zoomOut.addEventListener("click", () => { state.scale = Math.max(0.75, state.scale - 0.25); applyImageTransform(); });
elements.zoomReset.addEventListener("click", resetImageTransform);

let dragStart = null;
elements.imageStage.addEventListener("pointerdown", (event) => {
  if (state.scale <= 1) return;
  dragStart = { x: event.clientX, y: event.clientY, tx: state.translateX, ty: state.translateY };
  elements.imageStage.classList.add("is-dragging");
  elements.imageStage.setPointerCapture(event.pointerId);
});
elements.imageStage.addEventListener("pointermove", (event) => {
  if (!dragStart) return;
  state.translateX = dragStart.tx + (event.clientX - dragStart.x) / state.scale;
  state.translateY = dragStart.ty + (event.clientY - dragStart.y) / state.scale;
  applyImageTransform();
});
elements.imageStage.addEventListener("pointerup", () => {
  dragStart = null;
  elements.imageStage.classList.remove("is-dragging");
});

function openSearch() {
  elements.searchDialog.showModal();
  requestAnimationFrame(() => elements.searchInput.focus());
  search(elements.searchInput.value);
}

elements.searchButton.addEventListener("click", openSearch);
elements.searchInput.addEventListener("input", () => search(elements.searchInput.value));
window.addEventListener("resize", () => requestAnimationFrame(drawConnections));
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    openSearch();
  }
});

async function init() {
  const response = await fetch("data/archive.json");
  if (!response.ok) throw new Error("无法加载档案数据");
  state.archive = await response.json();
  buildFlowModel();
  renderFlow();
  const requestedId = location.hash.slice(1).toUpperCase();
  if (requestedId && getLetter(requestedId)) openReader(requestedId);
  elements.loading.classList.add("is-hidden");
}

init().catch((error) => {
  elements.loading.textContent = `${error.message}。请通过本地服务器打开 demo。`;
  console.error(error);
});
