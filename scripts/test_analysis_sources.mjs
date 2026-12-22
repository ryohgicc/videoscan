import assert from 'node:assert/strict';
import test from 'node:test';
import { composeAnalysisMarkdown, renderAnalysisSources } from '../public/analysis-sources.js';

test('分析结果按输入顺序保留每条来源，包括重复来源', () => {
  const sources = [
    { title: '第一条视频', source: 'https://example.com/one' },
    { title: '第二条视频', source: 'https://example.com/two' },
    { title: '第一条视频', source: 'https://example.com/one' },
  ];
  const markdown = composeAnalysisMarkdown('## 分析结论\n内容', sources);
  assert.match(markdown, /视频 1：第一条视频 \[查看视频\]\(https:\/\/example\.com\/one\)/);
  assert.match(markdown, /视频 2：第二条视频 \[查看视频\]\(https:\/\/example\.com\/two\)/);
  assert.match(markdown, /视频 3：第一条视频/);
  const html = renderAnalysisSources(sources);
  assert.ok(html.indexOf('视频 1：第一条视频') < html.indexOf('视频 2：第二条视频'));
  assert.ok(html.indexOf('视频 2：第二条视频') < html.indexOf('视频 3：第一条视频'));
});

test('旧记录和本地文件没有网页链接时仍显示来源', () => {
  const sources = [{ originalName: '本地录音.mp4', source: '/tmp/audio.mp4' }, {}];
  assert.match(composeAnalysisMarkdown('结论', sources), /视频 1：本地录音\.mp4（无视频链接）/);
  assert.match(composeAnalysisMarkdown('结论', sources), /视频 2：未命名视频（无视频链接）/);
  assert.doesNotMatch(renderAnalysisSources(sources), /href=/);
  assert.equal(composeAnalysisMarkdown('', sources), '');
});

test('来源标题和链接不会注入 HTML 或 Markdown 结构', () => {
  const sources = [
    { title: '<script>[标题]</script>', source: 'javascript:alert(1)' },
    { title: '可访问', source: 'https://example.com/a)b' },
  ];
  const html = renderAnalysisSources(sources);
  assert.doesNotMatch(html, /<script>|javascript:/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /https:\/\/example\.com\/a%29b/);
  const markdown = composeAnalysisMarkdown('结论', sources);
  assert.match(markdown, /\\<script\\>\\\[标题\\\]/);
  assert.doesNotMatch(markdown, /javascript:/);
});
