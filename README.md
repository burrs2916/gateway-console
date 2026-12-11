# Gateway Console

边缘网关控制台（Angular 19 + PrimeNG + ECharts + Monaco）。通过代理接入三个后端：
edge-conductor HTTP API、云端 DFY 后端、edge-conductor WebSocket。

## 快速启动

```bash
npm install   # 首次
npm start     # ng serve，http://localhost:4200，自动带 proxy.conf.json
```

端口被占用时先排查（本项目以外不得占用 4200）：

```bash
# macOS/Linux
lsof -nP -iTCP:4200 -sTCP:LISTEN
# Windows
netstat -ano | findstr :4200
```

### 代理链路（proxy.conf.json，仅 dev serve 生效）

| 路径 | 目标 | 归属服务 |
|---|---|---|
| `/api` | `http://127.0.0.1:8084` | edge-conductor HTTP |
| `/admin-api` | `http://127.0.0.1:48085` | DFY 后端（Java） |
| `/ws` | `ws://127.0.0.1:8085` | edge-conductor WebSocket |

启动前确认三个目标端口在监听，否则页面能开、接口全红：

```bash
lsof -nP -iTCP:8084 -sTCP:LISTEN   # edge-conductor
lsof -nP -iTCP:48085 -sTCP:LISTEN  # dfy-backend
```

## 环境文件

| 配置 | 文件 | 触发方式 | API 基址 |
|---|---|---|---|
| development | `src/environments/environment.ts` | `npm start` / `ng serve`（默认） | 留空 = 走代理（同源） |
| production | `src/environments/environment.prod.ts` | `npm run build:prod`（fileReplacements） | 留空 = 运行时同源推断 |
| staging | `src/environments/environment.staging.ts` | `npm run build:staging` | `http://staging-api.gateway.example.com` |

`AppConfigService` 支持 URL 参数 `cloudApi` 覆盖云端 API 地址（平台内嵌时注入）。
WebSocket 未配置时默认 `ws://127.0.0.1:8085`。

## 日志

- 日志门面：`src/app/core/services/logger.service.ts`，读 `environment.logging`：
  - dev：`level: debug`、`enableConsole: true`
  - prod：`level: error`、`enableConsole: false`（生产静默）
  - 超过 `maxLogEntries` 条后自动静默，防刷屏
- 业务代码统一走 `logger.*`，禁止再写裸 `console.*`（`src/main.ts` 全局错误兜底除外）。
- `logs/dev-server-*.log` 是 `npm start > logs/...` 重定向的陈旧产物，可随时删除、自动再生，不入库。

## 生产构建

```bash
npm run build:prod   # 产物 dist/gateway-console/browser（约 17M）
```

生产形态按同源托管设计（页面与 `/api` 同源免 CORS，见 `environment.prod.ts` 注释）。

## 运维平台集成（dfy-ops）

平台已注册服务 `gateway-console`：

| 项 | 值 |
|---|---|
| 启动命令 | `npm start`（平台 shell 托管） |
| 状态检测 | 4200 端口可达 = 运行中 |
| 「已安装」判定 | `package.json` + `proxy.conf.json` 存在 |
| 依赖服务 | edge-conductor（8084/8085）、dfy-backend（48085） |
| Windows 部署目录 | `C:/services/gateway-console` |

部署：把本项目完整复制到部署目录 → `npm install` → 平台内启停（或手动 `npm start`）。
