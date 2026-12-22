# VideoScan

VideoScan 是一个本地运行的视频采集、转写和内容分析工具，适合把抖音、小红书等平台的视频整理成可检索的文字稿，再批量分析脚本结构、利益点和可复用表达。

## 功能概览

- `Agent 一键分析`：输入关键词、平台、筛选条件和总结目标，一次完成采集、筛选、转写和总结。
- `关键词→链接`：批量采集抖音/小红书候选视频，按平台、最低点赞量、发布时间和数量筛选，再确认进入转写。
- `链接→文稿`：批量粘贴视频链接或上传本地音视频，使用本地 Whisper、火山引擎或 OpenAI 兼容 ASR 转写。
- 粘贴包含分享文案的内容后，可点“清洗链接”提取所有链接，每行保留一个；未找到链接时保留原文。
- 转写任务分别显示音视频时长和处理耗时；旧记录未保存音视频时长时显示“未记录”。转写不再自动生成摘要，需要分析时可使用 `文稿→总结`。
- 任务队列中可对失败的转写点击“重试”，重新处理原链接或上传文件；重试会创建新任务，原失败记录保留在当前队列中。Agent 转写的手动重试不会自动更新已生成的分析结果。
- `文稿→总结`：选择历史转写记录，让 OpenAI 兼容模型生成结构化 Markdown 分析。关联视频按输入顺序编号，分析结果末尾、复制内容和排版页面都附带来源清单；历史记录未保存链接时会标明。点击“美化与导出”可在当前页面编辑结果、切换三套海报模板和画布尺寸，导出或复制 PNG 图片，也可复制 Markdown 或排版后的内容。
- 断点恢复：服务重启后，Agent 会从已保存的采集、筛选或转写阶段继续执行。
- 停止执行：可停止 Agent 的采集、排队任务和正在运行的下载/FFmpeg/Whisper 子进程；已完成的转写会保留，停止后不会进入总结。
- 实时状态：显示 Agent 当前阶段、执行时长、逐条转写成功/失败日志和失败原因。
- 历史与导出：保存采集、转写和分析历史，支持复制文字、复制链接、导出 TXT/SRT/Markdown/CSV。
- 浏览器扩展：在支持的平台视频页面上一键提交当前链接或扫描页面链接。

## 快速开始

### 1. 安装依赖

需要 Node.js 18+、FFmpeg，以及所选转写后端对应的依赖。

```bash
npm install
cp .env.example .env
```

### 2. 配置转写和总结

最简单的本地转写配置：

```dotenv
ASR_BACKEND=faster-whisper
FW_MODEL_SIZE=small
FW_DEVICE=auto
```

如果需要 `Agent 一键分析` 或 `文稿→总结`，还需要配置 OpenAI 兼容 API：

```dotenv
OPENAI_API_KEY=your_key
OPENAI_API_BASE=https://api.openai.com/v1
OPENAI_SUMMARY_MODEL=gpt-4o-mini
```

也可以在网页的“设置”中填写配置。保存后会写入 `.env`，并更新当前服务进程。

摘要连接测试和历史文稿分析使用模型默认的 `temperature`（控制回答的随机性），兼容只接受默认值的模型。

### 3. 启动

```bash
npm run dev
```

打开 [http://localhost:3333](http://localhost:3333)。

仅在本机使用时，可在 `.env` 设置 `VIDEOSCAN_HOST=127.0.0.1`，避免局域网访问。

### 4. 检查

```bash
npm run check
node --check public/app.js
node --test scripts/test_analysis_sources.mjs
git diff --check
```

## Agent 工作流

Agent 按以下顺序执行：

```text
关键词采集
  → 平台 / 最低点赞量 / 近几天发布 / 最多分析视频数筛选
  → 只把筛选后的入选视频送入转写
  → 汇总已成功转写的文稿
  → 输出总结和用于分析的视频链接
```

页面会显示四个阶段：

1. 采集候选视频
2. 筛选候选视频
3. 转写入选视频
4. 生成总结

采集条数是每个关键词、每个平台的候选数量上限，默认 100，最大 500。筛选后的“最多分析视频数”决定进入转写的数量。某条转写失败不会阻塞其他视频；Agent 会把失败原因写入日志，并使用成功转写的结果继续总结。若全部失败，任务会失败。

点击“停止执行”后，任务状态会先变为“停止中”，随后变为“已停止”。重新启动服务时，未完成的 Agent 任务会自动恢复；已完成的转写不会重复处理。

## 文稿分析限制

普通 `文稿→总结` 不限制选择条数。每条文字稿默认最多发送 6000 字符，超出部分会截断；单条长度允许在 `500` 到 `30000` 字符之间调整。

提交前会检查完整提示词：使用 UTF-8 字节数作为保守的 token 估算，额外预留 4096 token 给回答。估算可能高于实际用量；不同服务的分词和额外开销也可能不同，因此最终仍以服务端限制为准。超出时请减少记录数或单条文字上限。

上下文上限优先使用设置中的数值，否则尝试从模型接口读取。接口不提供上限时，需要按照当前模型服务商的说明在设置中填写；更换模型后也应核对该值。

配置项：

```dotenv
HISTORY_ANALYSIS_CONTEXT_TOKENS=
HISTORY_ANALYSIS_MAX_CHARS=6000
```


## 视频链接采集

默认使用本地开源工具解析链接，避免依赖付费解析 API：

```dotenv
VIDEO_INFO_PROVIDER=local-tools
DOUYIN_DOWNLOADER_DIR=/absolute/path/to/douyin-downloader
DOUYIN_PYTHON=/absolute/path/to/douyin-downloader/.venv/bin/python
XHS_DOWNLOADER_DIR=/absolute/path/to/XHS-Downloader
XHS_PYTHON=python3
XHS_COOKIE=your_xiaohongshu_web_cookie
```

安装抖音下载器：

```bash
git clone https://github.com/jiji262/douyin-downloader.git ../douyin-downloader
cd ../douyin-downloader
python3 -m pip install -r requirements.txt
cp config.example.yml config.yml
```

本机验证过的抖音下载器版本为 `7fb68ad`。升级前保留原目录，在独立目录验证后再修改 `DOUYIN_DOWNLOADER_DIR`。可继续使用原 Python 环境，并将新目录中的 `config/cookies.json` 链接到原登录文件。macOS 可设置 `DOUYIN_CA_FILE=/etc/ssl/cert.pem`，仅为抖音子进程指定可信证书，保持证书校验开启。

安装小红书下载器：

```bash
git clone https://github.com/JoeanAmier/XHS-Downloader.git ../XHS-Downloader
cd ../XHS-Downloader
python3 -m pip install -r requirements.txt
```

如果把 `XHS-Downloader/` 或 `MediaCrawler/` 放在项目根目录，它们会被本地运行使用，但这些目录属于外部依赖，不会提交到 Git。

需要时也可以使用解析 API：

```dotenv
VIDEO_INFO_PROVIDER=ai-douyin
AI_DOUYIN_API_KEY=your_key
```

或：

```dotenv
VIDEO_INFO_PROVIDER=tikhub
TIKHUB_TOKEN=your_token
```

下载器有 `config/cookies.json` 时，VideoScan 使用 `scripts/douyin-single.yml` 读取登录状态，只提交当前链接，不加载下载器 `config.yml` 中的其他链接或设置，也不写下载器历史库。没有该文件时沿用下载器原配置。

抖音详情请求返回 HTTP 403 且下载器退出后没有生成媒体文件时，任务直接报告失败。可在抖音确认作品是否可访问，或通过“上传本地文件”转写已获授权的视频。

## 转写后端

### faster-whisper

默认的本地方案：

```dotenv
ASR_BACKEND=faster-whisper
FW_PYTHON=python3
FW_MODEL_SIZE=small
FW_DEVICE=auto
```

### 火山引擎

```dotenv
ASR_BACKEND=volcengine
VOLCENGINE_API_KEY=your_key
VOLCENGINE_RESOURCE_ID=volc.seedasr.auc
VOLCENGINE_ASR_BASE=https://openspeech.bytedance.com/api/v3/auc/bigmodel
```

### OpenAI 兼容 ASR

```dotenv
ASR_BACKEND=openai
OPENAI_API_KEY=your_key
OPENAI_TRANSCRIBE_MODEL=whisper-1
```

## 数据和目录

运行数据默认保存在 `data/`，包括：

- `history.jsonl`：转写历史。
- `collector-history.jsonl`：采集历史。
- `analysis-history.jsonl`：分析历史。
- `agent-task.json`：当前 Agent 任务和断点。
- `collector/`：采集会话、日志和状态。

下载文件、音频、字幕和临时任务文件也会写入 `data/` 或 `uploads/`。这些目录已加入 `.gitignore`，不会提交到 Git。

设置中的“转写后删除视频”默认开启（`DELETE_VIDEO_AFTER_TRANSCRIBE=true`）。文稿和字幕保存后立即删除任务目录中的视频副本。保留音频、文稿和字幕，识别失败时保留视频。上传原件和历史文件不受影响。

## 浏览器扩展

扩展位于 `extension/`，使用 Chrome/Edge Manifest V3。

1. 启动 VideoScan。
2. 打开 Chrome 或 Edge 的扩展管理页面。
3. 开启开发者模式，选择“加载已解压的扩展程序”。
4. 选择本项目的 `extension/` 目录。
5. 在支持的视频页面点击浮动的 `VS` 按钮。

扩展支持提交当前视频链接，也支持扫描当前页面中的视频链接。完成后的任务会出现在 `链接→文稿` 历史中。

## 运行说明

- 默认最大并发任务数为 2，可通过 `MAX_CONCURRENT_JOBS` 调整，范围为 1 到 8。
- 采集器和转写任务会把实时日志写入页面。
- 复制按钮会显示“复制成功”或“复制失败，请检查浏览器权限”的 Toast。
- 海报排版页面需要联网加载渲染与导出依赖；复制图片和排版内容需要浏览器支持并允许剪贴板访问。远程图片可能因来源网站限制而无法导出。
- 修改 `.env` 后建议重启服务，确保所有配置都已重新加载。
