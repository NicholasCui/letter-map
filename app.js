const state = {
  archive: null,
  letterIndex: 0,
  pageIndex: 0,
  tab: "transcript",
  scale: 1,
  translateX: 0,
  translateY: 0,
  suppressScrollSync: false,
  collectedClues: [],
};

const chapterSteps = [
  {
    id: "L025",
    prompt: "找出写信人如何定义“朋友”和“女朋友”的边界。",
    evidence: "L025：写信人主动解释“朋友／女友”称谓，并回应王伟对她的第一印象。",
  },
  {
    id: "L026",
    prompt: "留意这封 11 页长信正在回应一封怎样的缺失来信。",
    evidence: "L026：写信人回应王伟的“诉苦信”，延续朋友、家庭、部队处境和孤独等话题。",
  },
  {
    id: "L021",
    prompt: "切换视角：看看王伟自己写给家人时，透露了怎样的部队处境。",
    evidence: "L021：王伟从峨山写给家人，谈偏远驻地、思家和生活用品，让缺失的诉苦内容有了旁证。",
  },
  {
    id: "L014",
    prompt: "寻找“探家、退伍、留在昆明”这几个时间连续的选择。",
    evidence: "L014：探亲假、七月探家、当年退伍和是否留在昆明，构成明确的时间节点。",
  },
  {
    id: "L016",
    prompt: "找出照片、两封信和“女朋友”称呼如何与前面的材料呼应。",
    evidence: "L016：两封未确认收到的信、寄出的照片和再次出现的关系边界，把多封信连接起来。",
  },
];

const elements = {
  loading: document.querySelector("#loadingState"),
  letterList: document.querySelector("#letterList"),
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
  searchButton: document.querySelector("#searchButton"),
  searchDialog: document.querySelector("#searchDialog"),
  searchInput: document.querySelector("#searchInput"),
  searchResults: document.querySelector("#searchResults"),
  tabs: [...document.querySelectorAll("[data-tab]")],
  chapterIntro: document.querySelector("#chapterIntro"),
  startChapter: document.querySelector("#startChapter"),
  missionBar: document.querySelector("#missionBar"),
  missionStep: document.querySelector("#missionStep"),
  missionPrompt: document.querySelector("#missionPrompt"),
  progressDots: document.querySelector("#progressDots"),
  collectClue: document.querySelector("#collectClue"),
  conclusionDialog: document.querySelector("#conclusionDialog"),
  evidenceList: document.querySelector("#evidenceList"),
  restartChapter: document.querySelector("#restartChapter"),
  enterArchive: document.querySelector("#enterArchive"),
};

function escapeHtml(value = "") {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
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
      flushParagraph();
      closeList();
      closeQuote();
      continue;
    }
    if (line.startsWith("### ")) {
      flushParagraph();
      closeList();
      closeQuote();
      html += `<h3>${inlineMarkdown(line.slice(4))}</h3>`;
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      flushParagraph();
      closeQuote();
      if (!inList) html += "<ul>";
      inList = true;
      html += `<li>${inlineMarkdown(line.replace(/^[-*]\s+/, ""))}</li>`;
      continue;
    }
    if (line.startsWith(">")) {
      flushParagraph();
      closeList();
      if (!inQuote) html += "<blockquote>";
      inQuote = true;
      const quote = line.replace(/^>\s?/, "");
      if (quote) html += `<p>${inlineMarkdown(quote)}</p>`;
      continue;
    }
    if (line.startsWith("|")) {
      flushParagraph();
      closeList();
      closeQuote();
      html += `<p><code>${inlineMarkdown(line)}</code></p>`;
      continue;
    }
    closeList();
    closeQuote();
    paragraph.push(line);
  }

  flushParagraph();
  closeList();
  closeQuote();
  return html;
}

function currentLetter() {
  return state.archive.letters[state.letterIndex];
}

function currentPage() {
  return currentLetter().pages[state.pageIndex];
}

function compactDate(date) {
  const match = date.match(/1996[-年](\d{1,2})[-月](\d{1,2})/);
  if (!match) return date.slice(0, 12);
  return `${match[1].padStart(2, "0")}.${match[2].padStart(2, "0")}`;
}

function renderLetterList() {
  elements.letterList.innerHTML = state.archive.letters
    .map((letter, index) => `
      <button class="letter-link" type="button" data-letter-index="${index}" aria-current="${index === state.letterIndex}">
        <span aria-hidden="true"></span>
        <span>
          <span>${escapeHtml(letter.title)}</span>
          <small>${escapeHtml(compactDate(letter.date))} · ${letter.pages.length} 页</small>
        </span>
      </button>
    `)
    .join("");

  elements.letterList.querySelectorAll("[data-letter-index]").forEach((button) => {
    button.addEventListener("click", () => selectLetter(Number(button.dataset.letterIndex)));
  });
}

function renderHeader() {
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

function currentChapterStepIndex() {
  return chapterSteps.findIndex((step) => step.id === currentLetter().id);
}

function renderMission() {
  const stepIndex = currentChapterStepIndex();
  const step = chapterSteps[stepIndex] ?? chapterSteps[0];
  elements.missionStep.textContent = `线索 ${stepIndex + 1} / ${chapterSteps.length}`;
  elements.missionPrompt.textContent = step.prompt;
  elements.progressDots.innerHTML = chapterSteps.map((_, index) => {
    const className = index < stepIndex ? "is-complete" : index === stepIndex ? "is-current" : "";
    return `<span class="progress-dot ${className}"></span>`;
  }).join("");
  elements.collectClue.innerHTML = stepIndex === chapterSteps.length - 1
    ? '记下最后线索，查看发现 <span aria-hidden="true">→</span>'
    : '记下线索，继续下一封 <span aria-hidden="true">→</span>';
}

function applyImageTransform() {
  elements.pageImage.style.setProperty("--scale", state.scale);
  elements.pageImage.style.setProperty("--tx", `${state.translateX}px`);
  elements.pageImage.style.setProperty("--ty", `${state.translateY}px`);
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
  updateTranscriptCurrentPage();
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
  elements.textContent.innerHTML = `
    <section class="section-block">
      <h2>${escapeHtml(title)}</h2>
      <div class="markdown-copy">${markdownToHtml(content)}</div>
    </section>
  `;
}

function renderArchive() {
  const letter = currentLetter();
  const omitted = ["内容摘要", "原文转录", "校勘说明", "待复核点"];
  const sections = letter.sections.filter((section) => !omitted.some((title) => section.title.startsWith(title)));
  elements.textContent.innerHTML = sections.map((section) => `
    <section class="section-block">
      <h2>${escapeHtml(section.title)}</h2>
      <div class="markdown-copy">${markdownToHtml(section.content)}</div>
    </section>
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

function renderTabs() {
  elements.tabs.forEach((tab) => tab.setAttribute("aria-selected", String(tab.dataset.tab === state.tab)));
}

function renderAll() {
  renderLetterList();
  renderMission();
  renderHeader();
  renderImage();
  renderTabs();
  renderText();
}

function showConclusion() {
  elements.evidenceList.innerHTML = state.collectedClues
    .map((evidence) => `<li>${escapeHtml(evidence)}</li>`)
    .join("");
  elements.conclusionDialog.showModal();
}

function advanceChapter() {
  const stepIndex = currentChapterStepIndex();
  const step = chapterSteps[stepIndex];
  if (step && !state.collectedClues.includes(step.evidence)) state.collectedClues.push(step.evidence);
  if (stepIndex >= chapterSteps.length - 1) {
    showConclusion();
    return;
  }
  const nextId = chapterSteps[stepIndex + 1].id;
  const nextIndex = state.archive.letters.findIndex((letter) => letter.id === nextId);
  if (nextIndex >= 0) selectLetter(nextIndex);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function selectLetter(index) {
  state.letterIndex = index;
  state.pageIndex = 0;
  state.tab = "transcript";
  history.replaceState(null, "", `#${currentLetter().id}`);
  renderAll();
}

function selectPage(index, scrollTranscript) {
  state.suppressScrollSync = true;
  state.pageIndex = Math.max(0, Math.min(index, currentLetter().pages.length - 1));
  renderImage();
  if (scrollTranscript && state.tab === "transcript") {
    const target = elements.textContent.querySelector(`[data-transcript-page="${state.pageIndex}"]`);
    if (target) {
      const containerTop = elements.textContent.getBoundingClientRect().top;
      const targetTop = target.getBoundingClientRect().top - containerTop + elements.textContent.scrollTop;
      const hasInternalScroll = elements.textContent.scrollHeight > elements.textContent.clientHeight + 4;
      if (hasInternalScroll) {
        elements.textContent.scrollTop = Math.max(0, targetTop - 18);
      } else {
        const topbarHeight = document.querySelector(".topbar")?.offsetHeight ?? 0;
        window.scrollTo({
          top: window.scrollY + target.getBoundingClientRect().top - topbarHeight - 12,
          behavior: "auto",
        });
      }
    }
  }
  window.setTimeout(() => {
    state.suppressScrollSync = false;
  }, 350);
}

function updateTranscriptCurrentPage() {
  elements.textContent.querySelectorAll("[data-transcript-page]").forEach((section, index) => {
    section.classList.toggle("is-current", index === state.pageIndex);
  });
}

let scrollFrame;
elements.textContent.addEventListener("scroll", () => {
  if (state.tab !== "transcript" || state.suppressScrollSync) return;
  cancelAnimationFrame(scrollFrame);
  scrollFrame = requestAnimationFrame(() => {
    const sections = [...elements.textContent.querySelectorAll("[data-transcript-page]")];
    if (!sections.length) return;
    const marker = elements.textContent.scrollTop + 90;
    const containerTop = elements.textContent.getBoundingClientRect().top;
    let active = sections[0];
    const atBottom = elements.textContent.scrollTop + elements.textContent.clientHeight >= elements.textContent.scrollHeight - 4;
    if (atBottom) {
      active = sections.at(-1);
    } else {
      for (const section of sections) {
        const sectionTop = section.getBoundingClientRect().top - containerTop + elements.textContent.scrollTop;
        if (sectionTop <= marker) active = section;
        else break;
      }
    }
    const index = Number(active.dataset.transcriptPage);
    if (index !== state.pageIndex) {
      state.pageIndex = index;
      renderImage();
    }
  });
});

function excerpt(text, query) {
  const normalized = text.replace(/[#>*_`|\[\]()]/g, " ").replace(/\s+/g, " ").trim();
  const index = normalized.toLowerCase().indexOf(query.toLowerCase());
  const start = Math.max(0, index - 46);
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
  for (const [letterIndex, letter] of state.archive.letters.entries()) {
    const sources = [
      ...letter.pages.filter((page) => page.transcript).map((page, pageIndex) => ({ kind: `第 ${page.index} 页转录`, text: page.transcript, pageIndex })),
      { kind: "内容摘要", text: letter.summary },
      { kind: "校勘", text: letter.notes },
      ...letter.sections.map((section) => ({ kind: section.title, text: section.content })),
    ];
    for (const source of sources) {
      if (source.text.toLowerCase().includes(trimmed.toLowerCase())) {
        results.push({ letterIndex, letter, source, snippet: excerpt(source.text, trimmed) });
      }
    }
  }
  elements.searchResults.innerHTML = results.length
    ? results.slice(0, 40).map((result, index) => `
      <button class="search-result" type="button" data-result-index="${index}">
        <strong>${escapeHtml(result.letter.id)} · ${escapeHtml(result.source.kind)}</strong>
        <span>${highlight(result.snippet, trimmed)}</span>
      </button>
    `).join("")
    : `<p class="empty-state">没有找到“${escapeHtml(trimmed)}”。</p>`;
  elements.searchResults.querySelectorAll("[data-result-index]").forEach((button) => {
    button.addEventListener("click", () => {
      const result = results[Number(button.dataset.resultIndex)];
      state.letterIndex = result.letterIndex;
      state.pageIndex = result.source.pageIndex ?? 0;
      state.tab = result.source.pageIndex === undefined ? "archive" : "transcript";
      elements.searchDialog.close();
      renderAll();
      if (result.source.pageIndex !== undefined) {
        elements.textContent.querySelector(`[data-transcript-page="${result.source.pageIndex}"]`)?.scrollIntoView({ block: "start" });
      }
    });
  });
}

elements.tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    state.tab = tab.dataset.tab;
    renderTabs();
    renderText();
  });
});

elements.prevPage.addEventListener("click", () => selectPage(state.pageIndex - 1, true));
elements.nextPage.addEventListener("click", () => selectPage(state.pageIndex + 1, true));
elements.zoomIn.addEventListener("click", () => {
  state.scale = Math.min(3.5, state.scale + 0.25);
  applyImageTransform();
});
elements.zoomOut.addEventListener("click", () => {
  state.scale = Math.max(0.75, state.scale - 0.25);
  applyImageTransform();
});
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
elements.startChapter.addEventListener("click", () => {
  state.collectedClues = [];
  const firstIndex = state.archive.letters.findIndex((letter) => letter.id === chapterSteps[0].id);
  if (firstIndex >= 0) selectLetter(firstIndex);
  elements.chapterIntro.classList.add("is-hidden");
});
elements.collectClue.addEventListener("click", advanceChapter);
elements.restartChapter.addEventListener("click", () => {
  elements.conclusionDialog.close();
  state.collectedClues = [];
  const firstIndex = state.archive.letters.findIndex((letter) => letter.id === chapterSteps[0].id);
  if (firstIndex >= 0) selectLetter(firstIndex);
});
elements.enterArchive.addEventListener("click", () => elements.conclusionDialog.close());
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    openSearch();
  }
  if (event.key === "ArrowLeft" && !elements.searchDialog.open) selectPage(state.pageIndex - 1, true);
  if (event.key === "ArrowRight" && !elements.searchDialog.open) selectPage(state.pageIndex + 1, true);
});

async function init() {
  const response = await fetch("data/archive.json");
  if (!response.ok) throw new Error("无法加载档案数据");
  state.archive = await response.json();
  const requestedId = location.hash.slice(1).toUpperCase();
  const requestedIndex = state.archive.letters.findIndex((letter) => letter.id === requestedId);
  if (requestedIndex >= 0) state.letterIndex = requestedIndex;
  renderAll();
  elements.loading.classList.add("is-hidden");
}

init().catch((error) => {
  elements.loading.textContent = `${error.message}。请通过本地服务器打开 demo。`;
  console.error(error);
});
