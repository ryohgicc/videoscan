const DEFAULT_MARKDOWN = `# Markdown 信息发布简报

> 用瑞士国际主义的网格、留白和单一高亮色，把结构化内容排版成可分享长图。

## 三个设计原则

- 大标题轻字重，越大越克制
- 页面只保留一个高饱和视觉锚点
- 代码、表格、引用都作为信息证据块处理

## 推荐工作流

1. 先写清楚标题、引用和小节层级
2. 再切换 IKB、柠檬黄或安全橙模板
3. 最后导出 PNG，用于社媒、群聊或内部简报

---

### 示例代码

\`\`\`js
const post = {
  title: "Markdown Poster Studio",
  system: "Swiss Grid",
  accent: "IKB",
};

console.log(\`Exporting: \${post.title}\`);
\`\`\`

### 数据表格

| 模块 | 状态 | 说明 |
| --- | --- | --- |
| 标题 | 已优化 | 轻字重 + 大字号 |
| 引用 | 已优化 | 独立证据块 |
| 表格 | 已优化 | 发丝线 + 固定布局 |

[查看灵感库](https://example.com)
`;

const templates = [
  { id: "editorial", name: "IKB 网格蓝", badge: "IKB / Grid" },
  { id: "brand", name: "柠檬黄简报", badge: "Lemon / Brief" },
  { id: "scrapbook", name: "安全橙标注", badge: "Orange / Mark" },
];

const canvasPresets = [
  {
    id: "portrait",
    name: "海报竖版",
    className: "poster-size-portrait",
    exportWidth: 1080,
  },
  {
    id: "square",
    name: "社媒方图",
    className: "poster-size-square",
    exportWidth: 1080,
  },
  {
    id: "story",
    name: "故事长图",
    className: "poster-size-story",
    exportWidth: 1080,
  },
];

const state = {
  templateId: templates[0].id,
  presetId: canvasPresets[0].id,
  renderTimer: null,
  exportNode: null,
};

const elements = {};
let initialMarkdown = DEFAULT_MARKDOWN;

document.addEventListener("DOMContentLoaded", () => {
  document.body.classList.toggle("embedded", new URLSearchParams(location.search).has("embedded"));
  bindElements();
  setupMarkdownParser();
  mountSwitchers();
  bindEvents();
  try {
    initialMarkdown = sessionStorage.getItem("videoscan-poster-markdown") || DEFAULT_MARKDOWN;
    sessionStorage.removeItem("videoscan-poster-markdown");
  } catch {
    updateStatus("无法读取传入内容，请手动粘贴 Markdown。", true);
  }
  elements.markdownInput.value = initialMarkdown;
  applyTemplate(state.templateId);
  applyPreset(state.presetId);
  renderMarkdown(elements.markdownInput.value);
});

window.addEventListener("message", (event) => {
  if (event.origin !== location.origin || event.source !== window.parent ||
      event.data?.type !== "videoscan-analysis" || typeof event.data.markdown !== "string") return;
  initialMarkdown = event.data.markdown;
  elements.markdownInput.value = initialMarkdown;
  renderMarkdown(initialMarkdown);
});

function bindElements() {
  elements.markdownInput = document.getElementById("markdown-input");
  elements.previewContent = document.getElementById("preview-content");
  elements.posterFrame = document.getElementById("poster-frame");
  elements.previewTitle = document.getElementById("preview-title");
  elements.posterBadge = document.getElementById("poster-badge");
  elements.statusText = document.getElementById("status-text");
  elements.exportButton = document.getElementById("export-button");
  elements.copyImageButton = document.getElementById("copy-image-button");
  elements.copyMarkdownButton = document.getElementById("copy-markdown-button");
  elements.copyFormattedButton = document.getElementById("copy-formatted-button");
  elements.resetButton = document.getElementById("reset-button");
  elements.templateSwitcher = document.getElementById("template-switcher");
  elements.presetSwitcher = document.getElementById("preset-switcher");
}

function setupMarkdownParser() {
  if (!window.marked) {
    updateStatus("Markdown 解析库加载失败，请检查网络后刷新。", true);
    return;
  }

  marked.setOptions({
    gfm: true,
    breaks: true,
    headerIds: false,
    mangle: false,
  });
}

function mountSwitchers() {
  templates.forEach((template) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.textContent = template.name;
    button.dataset.templateId = template.id;
    elements.templateSwitcher.appendChild(button);
  });

  canvasPresets.forEach((preset) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.textContent = preset.name;
    button.dataset.presetId = preset.id;
    elements.presetSwitcher.appendChild(button);
  });
}

function bindEvents() {
  elements.markdownInput.addEventListener("input", () => {
    window.clearTimeout(state.renderTimer);
    state.renderTimer = window.setTimeout(() => {
      renderMarkdown(elements.markdownInput.value);
    }, 120);
  });

  elements.templateSwitcher.addEventListener("click", (event) => {
    const target = event.target.closest("[data-template-id]");
    if (!target) {
      return;
    }
    applyTemplate(target.dataset.templateId);
  });

  elements.presetSwitcher.addEventListener("click", (event) => {
    const target = event.target.closest("[data-preset-id]");
    if (!target) {
      return;
    }
    applyPreset(target.dataset.presetId);
  });

  elements.exportButton.addEventListener("click", () => {
    exportPreview("download").catch((error) => {
      console.error(error);
      updateStatus(error.message || "导出失败，请稍后重试。", true);
    });
  });

  elements.copyImageButton.addEventListener("click", () => {
    if (!navigator.clipboard?.write || !window.ClipboardItem) {
      updateStatus("当前浏览器不支持复制图片，请使用图片导出。", true);
      return;
    }
    try {
      const image = exportPreview("clipboard");
      navigator.clipboard.write([new ClipboardItem({ "image/png": image })])
        .then(() => updateStatus("图片已复制，可粘贴到支持图片的应用。"))
        .catch((error) => updateStatus(error.message || "复制图片失败，请检查浏览器权限。", true));
    } catch (error) {
      updateStatus(error.message || "复制图片失败，请检查浏览器权限。", true);
    }
  });

  elements.copyMarkdownButton.addEventListener("click", async () => {
    try {
      if (!elements.markdownInput.value.trim()) throw new Error("没有可复制的内容。");
      await navigator.clipboard.writeText(elements.markdownInput.value);
      updateStatus("Markdown 已复制。");
    } catch (error) {
      updateStatus(error.message || "复制失败，请检查浏览器权限。", true);
    }
  });

  elements.copyFormattedButton.addEventListener("click", async () => {
    try {
      if (!elements.markdownInput.value.trim()) throw new Error("没有可复制的内容。");
      if (!navigator.clipboard?.write || !window.ClipboardItem) throw new Error("当前浏览器不支持复制排版内容，请复制 Markdown。");
      renderMarkdown(elements.markdownInput.value);
      if (!window.marked || !window.DOMPurify) throw new Error("排版依赖加载失败，请检查网络。");
      const html = elements.previewContent.innerHTML;
      await navigator.clipboard.write([new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([elements.previewContent.innerText], { type: "text/plain" }),
      })]);
      updateStatus("排版内容已复制，可粘贴到支持富文本的应用。");
    } catch (error) {
      updateStatus(error.message || "复制失败，请检查浏览器权限。", true);
    }
  });

  elements.resetButton.addEventListener("click", () => {
    elements.markdownInput.value = initialMarkdown;
    renderMarkdown(initialMarkdown);
    updateStatus("已恢复原文。");
  });
}

function renderMarkdown(markdown) {
  const source = markdown.trim();

  if (!source) {
    elements.previewContent.innerHTML = `
      <div class="empty-state">
        <div>
          <h3>预览区域已就绪</h3>
          <p>在左侧输入 Markdown，这里会实时生成海报排版。</p>
        </div>
      </div>
    `;
    updateStatus("输入内容为空，已显示占位预览。");
    return "";
  }

  if (!window.marked || !window.DOMPurify) {
    elements.previewContent.innerHTML = `
      <div class="empty-state">
        <div>
          <h3>依赖加载失败</h3>
          <p>请确认网络可访问 CDN，然后刷新页面重试。</p>
        </div>
      </div>
    `;
    updateStatus("依赖加载失败，无法渲染 Markdown。", true);
    return "";
  }

  const normalizedSource = preprocessMarkdown(source);
  const rawHtml = marked.parse(normalizedSource);
  const sanitizedHtml = DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
  });

  elements.previewContent.innerHTML = sanitizedHtml;
  renderMath(elements.previewContent);
  updateStatus("预览已更新。");
  return sanitizedHtml;
}

function preprocessMarkdown(source) {
  // Treat single-line $$...$$ as inline emphasis instead of display math.
  return source.replace(/(?<!\\)\$\$([^\n]+?)\$\$/g, (_, content) => {
    return `**${content.trim()}**`;
  });
}

function applyTemplate(templateId) {
  const template = templates.find((item) => item.id === templateId) || templates[0];
  state.templateId = template.id;
  elements.posterFrame.dataset.theme = template.id;
  elements.previewTitle.textContent = template.name;
  elements.posterBadge.textContent = template.badge;
  syncActiveChip(elements.templateSwitcher, "templateId", template.id);
}

function applyPreset(presetId) {
  const preset = canvasPresets.find((item) => item.id === presetId) || canvasPresets[0];
  state.presetId = preset.id;
  elements.posterFrame.classList.remove(
    ...canvasPresets.map((item) => item.className),
  );
  elements.posterFrame.classList.add(preset.className);
  syncActiveChip(elements.presetSwitcher, "presetId", preset.id);
  updateStatus(`已切换为 ${preset.name}。`);
}

function syncActiveChip(container, key, activeId) {
  container.querySelectorAll(".chip").forEach((button) => {
    const isActive = button.dataset[key] === activeId;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

async function exportPreview(destination) {
  if (!window.htmlToImage) {
    throw new Error("导出库加载失败，请检查网络后刷新。");
  }

  if (!elements.markdownInput.value.trim()) throw new Error("没有可导出的内容，请先输入 Markdown。");
  if (!window.marked || !window.DOMPurify) throw new Error("排版依赖加载失败，请检查网络。");
  window.clearTimeout(state.renderTimer);
  renderMarkdown(elements.markdownInput.value);
  setExporting(true);
  updateStatus("正在准备海报长图...");

  try {
    const exportNode = createExportPoster();
    const activePreset = canvasPresets.find((item) => item.id === state.presetId) || canvasPresets[0];
    await waitForRender();
    await waitForAssets(exportNode);
    const metrics = getExportMetrics(exportNode);
    logExportMetrics(exportNode, metrics);
    assertExportNode(exportNode, metrics);

    const width = activePreset.exportWidth;
    const { height } = metrics;

    const pixelRatio = 2;
    const blob = await window.htmlToImage.toBlob(exportNode, {
      cacheBust: true,
      pixelRatio,
      width,
      height,
      backgroundColor: getComputedStyle(exportNode).backgroundColor,
      style: {
        width: `${width}px`,
      },
    });
    if (!blob) throw new Error("图片生成失败，请稍后重试。");

    const activeTemplate = templates.find((item) => item.id === state.templateId);
    const filename = buildFileName(activeTemplate?.id || "poster");
    if (destination === "download") {
      const url = URL.createObjectURL(blob);
      downloadDataUrl(url, filename);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      updateStatus(`长图导出成功：${filename}`);
    }
    return blob;
  } finally {
    destroyExportPoster();
    setExporting(false);
  }
}

function createExportPoster() {
  destroyExportPoster();

  const markup = getCurrentPosterMarkup();
  const activePreset = canvasPresets.find((item) => item.id === state.presetId) || canvasPresets[0];
  if (!markup.html) {
    throw new Error("没有可导出的内容，请先输入 Markdown。");
  }

  const sandbox = document.createElement("div");
  sandbox.className = "export-sandbox";
  sandbox.setAttribute("aria-hidden", "true");

  const exportNode = document.createElement("section");
  exportNode.className = "poster-frame poster-frame--export";
  exportNode.dataset.theme = markup.themeId;
  exportNode.style.width = `${activePreset.exportWidth}px`;

  const chrome = document.createElement("div");
  chrome.className = "poster-chrome poster-chrome--export";

  const badge = document.createElement("div");
  badge.className = "poster-badge";
  badge.textContent = markup.badge;

  const content = document.createElement("div");
  content.className = "poster-content poster-content--export markdown-body";
  applyExportBodyClass(content);
  content.innerHTML = markup.html;
  renderMath(content);

  chrome.appendChild(badge);
  chrome.appendChild(content);
  exportNode.appendChild(chrome);
  sandbox.appendChild(exportNode);
  document.body.appendChild(sandbox);

  state.exportNode = sandbox;
  return exportNode;
}

function renderMath(container) {
  if (!container || !window.renderMathInElement) {
    return;
  }

  window.renderMathInElement(container, {
    throwOnError: false,
    strict: "ignore",
    ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code"],
    delimiters: [
      { left: "\\[", right: "\\]", display: true },
      { left: "$", right: "$", display: false },
      { left: "\\(", right: "\\)", display: false },
    ],
  });
}

function destroyExportPoster() {
  if (state.exportNode) {
    state.exportNode.remove();
    state.exportNode = null;
  }
}

function getCurrentPosterMarkup() {
  return {
    themeId: state.templateId,
    badge: elements.posterBadge.textContent.trim(),
    html: elements.previewContent.innerHTML.trim(),
  };
}

function applyExportBodyClass(contentNode) {
  contentNode.classList.add("markdown-body--export");
}

function assertExportNode(exportNode, metrics) {
  const content = exportNode.querySelector(".poster-content--export");
  if (!content) {
    throw new Error("导出节点为空，未生成正文内容。");
  }

  const hasText = content.textContent.trim().length > 0;
  const hasElements = content.children.length > 0;
  if (!hasText && !hasElements) {
    throw new Error("导出节点为空，请先输入 Markdown。");
  }

  if (metrics.height < 120) {
    throw new Error("导出节点高度异常，已阻止生成空白图片。");
  }
}

function getExportMetrics(exportNode) {
  const rect = exportNode.getBoundingClientRect();
  const content = exportNode.querySelector(".poster-content--export");
  const contentRect = content ? content.getBoundingClientRect() : rect;
  const visibleChildren = content
    ? Array.from(content.children).filter(isVisibleBlock)
    : [];
  const overflowBlocks = content
    ? Array.from(content.querySelectorAll("table, pre")).filter(isVisibleBlock)
    : [];
  const lastElementBottom = visibleChildren.length
    ? Math.max(...visibleChildren.map((node) => node.getBoundingClientRect().bottom - rect.top))
    : Math.ceil(contentRect.bottom - rect.top);
  const tableBottom = overflowBlocks.length
    ? Math.max(...overflowBlocks.map((node) => node.getBoundingClientRect().bottom - rect.top))
    : 0;
  const contentBottom = Math.ceil(contentRect.bottom - rect.top);
  const width = Math.ceil(rect.width);
  const height = Math.ceil(
    Math.max(
      exportNode.offsetHeight,
      exportNode.scrollHeight,
      rect.height,
      contentBottom,
      lastElementBottom,
      tableBottom,
    ),
  ) + 12;

  return {
    width,
    height,
    contentBottom,
    lastElementBottom,
    tableBottom,
  };
}

function isVisibleBlock(node) {
  const rect = node.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function logExportMetrics(exportNode, metrics) {
  const content = exportNode.querySelector(".poster-content--export");
  const firstTable = content?.querySelector("table");
  const computed = firstTable ? getComputedStyle(firstTable) : null;

  console.info("[poster-export] metrics", {
    width: metrics.width,
    height: metrics.height,
    contentBottom: metrics.contentBottom,
    lastElementBottom: metrics.lastElementBottom,
    tableBottom: metrics.tableBottom,
    tableDisplay: computed?.display || null,
    tableOverflowX: computed?.overflowX || null,
  });

  if (computed && (computed.display === "block" || computed.overflowX === "auto")) {
    console.warn("[poster-export] export table styles did not switch correctly");
  }
}

function waitForRender() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
}

async function waitForAssets(container) {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const images = Array.from(container.querySelectorAll("img"));
  if (images.length === 0) {
    return;
  }

  await Promise.all(
    images.map((image) => {
      if (image.complete && image.naturalWidth > 0) {
        return Promise.resolve();
      }
      if (image.complete) {
        return Promise.reject(new Error(`图片加载失败: ${image.src}`));
      }

      return new Promise((resolve, reject) => {
        const cleanup = () => {
          image.removeEventListener("load", onLoad);
          image.removeEventListener("error", onError);
        };
        const onLoad = () => {
          cleanup();
          resolve();
        };
        const onError = () => {
          cleanup();
          reject(new Error(`图片加载失败: ${image.src}`));
        };

        image.addEventListener("load", onLoad, { once: true });
        image.addEventListener("error", onError, { once: true });
      });
    }),
  );
}

function buildFileName(prefix) {
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
    "-",
    String(now.getHours()).padStart(2, "0"),
    String(now.getMinutes()).padStart(2, "0"),
    String(now.getSeconds()).padStart(2, "0"),
  ].join("");

  return `markdown-poster-${prefix}-${stamp}.png`;
}

function downloadDataUrl(dataUrl, filename) {
  const link = document.createElement("a");
  link.download = filename;
  link.href = dataUrl;
  link.click();
}

function setExporting(isExporting) {
  elements.exportButton.disabled = isExporting;
  elements.copyImageButton.disabled = isExporting;
  elements.exportButton.textContent = isExporting ? "正在导出..." : "导出当前图片";
}

function updateStatus(message, isError = false) {
  elements.statusText.textContent = message;
  elements.statusText.style.color = isError ? "#b42318" : "";
}
