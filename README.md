# 聚焦看板（Focus Board）

个人专注工具。上半部「今日三件事」：一小时内聚焦三件事，完成一件才能加一件；下半部「作战地图」：九周项目挂图作战，时间轴随日期自动推进。多端实时同步，iPad 挂墙展示、墨水屏辅助查看。

- 线上地址：https://focus-board.xteq.cloud
- 主设备：iPad Air 2（768×1024 竖屏，一屏锁定）
- 平台：EdgeOne Pages（全球可用区，不含中国大陆，免备案）

---

## 功能特性

**今日聚焦**
- 居中大标题「聚 焦」，副标题「聚焦当下 · 一小时三件事」，行尾红色纪律标语「做完一件，才许加一件」
- 最多 3 件事，横向卡片并排；完成 → 划线变灰靠右，再点恢复；右上角 × 删除
- 占位提示随卡片数量右移/缩小，满 3 件自动消失并禁用输入
- 实时时钟 + 同步状态（● 已同步 / ○ 离线）

**作战地图**
- 五阶段网格布局（①② 并排、③ 跨列、④⑤ 并排）+ 里程碑 M1-M4 横排
- 当前阶段边框加粗 +「· 当前」标记
- 时间轴按天连续推进，红色填充，右侧百分比同步，跨天自动更新（每小时自查）

**多端同步**
- 每 2.5 秒静默轮询，内容未变不重绘（墨水屏友好）
- 离线可继续使用，恢复后自动补传
- 无用户系统、无本地存储，状态完全存于云端

---

## 技术栈

### 开发技术栈

| 层 | 技术 | 说明 |
|----|------|------|
| 前端 | 原生 HTML + 内联 CSS + 原生 JS（ES5） | 单文件应用，无框架、无构建、无依赖，兼容旧 WebView（iPad Air 2 / 墨水屏浏览器） |
| 同步 | XMLHttpRequest 轮询 | 相对路径 API `/api/state`，前端代码不感知部署域名 |
| 渲染 | DOM 最小化重绘 | 内容哈希比对，未变化不触碰 DOM |

### 部署技术栈

| 层 | 技术 | 说明 |
|----|------|------|
| 静态托管 | EdgeOne Pages | 全球可用区（不含中国大陆），静态资源 + Edge 函数同域部署 |
| 函数 | EdgeOne Edge Function | 入口 `edge-functions/api/state.js`，路由 `/api/state` |
| 存储 | EdgeOne Pages Blob（`@edgeone/pages-blob`） | 免控制台开通，免费 1GB，读取用强一致模式 |
| 部署工具 | EdgeOne Makers CLI | 一条命令部署生产环境 |

> 后端唯一依赖：`@edgeone/pages-blob@^0.0.16`

---

## 架构总览

```
浏览器（电脑 / iPad / 墨水屏）
        │  GET/POST /api/state
        ▼
  EdgeOne Pages（focus-board-global，全球加速）
        │
   ┌────┴────┐
   │         │
静态资源    Edge 函数 api/state.js
index.html   │  getStore("focus-board")
             ▼
      Blob 存储（按房间码 room_<r> 存 JSON）
```

- 状态结构：`{ v: 版本时间戳, tasks: [{ id, text, done }] }`
- 房间码：默认 `focus1`，可通过 `?r=xxx` 区分多份清单（URL 参数直接透传）

---

## 目录结构

```
.
├── README.md                      # 本文档
├── 聚焦看板项目需求说明书.md      # 需求说明（功能/数据/交互）
├── .gitignore                     # 排除敏感文件与构建产物
└── app/                           # 应用代码（部署目录）
    ├── index.html                 # 前端单文件应用
    ├── apple-touch-icon.png       # Safari 主屏幕图标
    ├── edge-functions/
    │   └── api/
    │       └── state.js           # 云端状态 API
    ├── package.json               # 依赖声明
    └── package-lock.json          # 依赖锁文件
```

---

## 本地开发

后端 API 托管在 EdgeOne，本地直接打开 `app/index.html` 即可预览界面（同步状态显示「离线」，任务增删改不落库）。需要完整联调时，走部署环境。

```bash
cd app
npm install        # 安装 @edgeone/pages-blob
```

---

## 部署

### 当前方案：EdgeOne Pages

前置条件：已安装并登录 [EdgeOne Makers CLI](https://www.edgeone.ai)，拥有已创建的 Pages 项目。

```bash
cd app
edgeone makers deploy -n focus-board-global -e production
```

- 项目名：`focus-board-global`，加速区域「全球可用区（不含中国大陆）」
- 自定义域名：CNAME 指向平台分配的域名即可绑定（本项目用 `focus-board.xteq.cloud`）
- 访问令牌：系统域名/预览地址有时效（约 3 小时），自定义域名无此限制

### 迁移到其他平台

前端零改动（API 是相对路径 `/api/state`）。只需两步：

1. **托管静态文件**：`index.html` + `apple-touch-icon.png`
2. **实现 `/api/state`**：把 `edge-functions/api/state.js` 的存储层换成目标平台的 KV/Blob

核心逻辑只有两个动作（以 `room` 为键存 JSON）：

| 动作 | 说明 |
|------|------|
| GET `/api/state?r=<room>` | 读 `room_<room>`，无则返回 `{v:0, tasks:[]}` |
| POST `/api/state?r=<room>` | 校验后写入 `room_<room>` |

**Cloudflare Pages（最接近的免费方案）**
- Functions 目录放 `state.js`，把 `import { getStore } from "@edgeone/pages-blob"` 换成 KV namespace 读写即可
- 静态资源与 Functions 同域，路由 `/api/state` 自动匹配

**Vercel / Netlify**
- 静态资源放根目录，`/api/state` 建 Serverless Function
- 持久化用平台 KV（Vercel KV / Netlify Blobs）或任意 JSON 存储（如 Supabase、Upstash）

**纯静态托管（GitHub Pages / Netlify Drop 等，无函数能力）**
- 状态接口无处落地，二选一：
  - 前端改造为 `localStorage` 单机模式（不同设备不再同步）
  - 接入第三方 BaaS（如 JSONBin、Supabase REST），把 `state.js` 的读写换成远程 API 调用

---

## 数据与安全说明

- 任务数据为**公开可读写**（无认证），适用个人 / 局域网信任场景；勿存放密码、密钥等敏感内容
- 接口有基础防护：房间码白名单校验、字段长度裁剪、任务数上限 20
- 代码中不包含任何密钥；`.env`、部署令牌、预览链接等均已被 `.gitignore` 排除
- 需要多用户隔离时，可升级为带认证的写入（如平台 Access Token 校验）

---

## API 参考

`GET /api/state?r=<room>`

```json
{ "v": 1787563384848, "tasks": [ { "id": "t1", "text": "示例事项", "done": false } ] }
```

`POST /api/state?r=<room>`，Body 同上结构，返回 `{ "ok": true, "v": <版本> }`。

---

## 版本记录

| 版本 | 日期 | 内容 |
|------|------|------|
| v1.0 | 2026-08-24 | 三件事卡片 + 作战地图 + 自定义域名上线 |
| v1.1 | 2026-08-25 | 纪律标语、字号放大加粗、版本管理准备 |

---

## License

MIT License，Copyright (c) 2026 haitaogd-sketch。详见 [LICENSE](LICENSE)。
