# GridOps Sentinel Agent

多 Agent 电网运维风险研判演示平台。项目把告警解析、任务规划、规程/案例检索、拓扑影响推演、风险评分、处置编排和报告生成串成一个可视化 Agent 工作流，适合用于 Agent/AI 驱动项目申报、作品集和在线演示。

## 亮点

- 面向工业运维的真实业务场景，不是普通聊天 Demo。
- 前端展示 7 个 Agent 的协同链路、执行轨迹、证据包、风险评分和处置计划。
- `npm run agent:demo` 会生成可提交的终端运行日志和审计 Trace。
- `npm run capture` 会生成工作流截图，存放在 `artifacts/`。
- 默认离线可跑，后续可把 RAG Agent 或 Report Agent 替换为真实 LLM API。

## 本地运行

```bash
npm install
npm run dev
```

打开 Vite 输出的地址，通常是 `http://127.0.0.1:5173`。

## 生成申报材料

```bash
npm run agent:demo
npm run capture
```

生成文件：

- `artifacts/agent-run-log.txt`
- `artifacts/agent-trace.json`
- `artifacts/workflow-dashboard.png`
- `artifacts/workflow-running.png`
- `artifacts/workflow-mobile.png`

## 部署

该项目是标准 Vite 静态应用，可部署到 Vercel、Netlify 或 GitHub Pages。

```bash
npm run build
```

构建产物在 `dist/`。

### GitHub Pages

仓库已经包含 `.github/workflows/pages.yml`。把代码推到 GitHub 的 `main` 分支后，在仓库 Settings → Pages 中选择 GitHub Actions，即可得到在线演示地址。
