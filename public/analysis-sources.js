function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function sourceDetails(record) {
  const title = String(record?.title || record?.originalName || record?.jobId || '未命名视频')
    .replace(/\s+/g, ' ').trim() || '未命名视频';
  let url = '';
  try {
    const parsed = new URL(String(record?.source || ''));
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      url = parsed.href.replace(/\)/g, '%29');
    }
  } catch {}
  return { title, url };
}

export function renderAnalysisSources(records) {
  if (!Array.isArray(records) || !records.length) return '';
  return `<ol class="video-source-list">${records.map((record, index) => {
    const { title, url } = sourceDetails(record);
    const link = url ? ` <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">查看视频</a>` : ' <span class="video-source-no-link">无视频链接</span>';
    return `<li><span>视频 ${index + 1}：${escapeHtml(title)}</span>${link}</li>`;
  }).join('')}</ol>`;
}

export function composeAnalysisMarkdown(analysis, records) {
  if (!analysis || !Array.isArray(records) || !records.length) return analysis || '';
  const lines = records.map((record, index) => {
    const { title, url } = sourceDetails(record);
    const safeTitle = title.replace(/[\\`*_{}\[\]<>]/g, '\\$&');
    return `${index + 1}. 视频 ${index + 1}：${safeTitle}${url ? ` [查看视频](${url})` : '（无视频链接）'}`;
  });
  return `${analysis.trimEnd()}\n\n## 关联视频\n\n${lines.join('\n')}`;
}
