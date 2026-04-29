import { agents, evidenceBase, type AgentId, type EvidenceItem, type Scenario } from "./data";

export type AgentStep = {
  id: string;
  agentId: AgentId;
  title: string;
  summary: string;
  input: string;
  output: string;
  artifacts: string[];
  confidence: number;
  riskDelta: number;
  durationMs: number;
};

export type MissionResult = {
  scenario: Scenario;
  steps: AgentStep[];
  evidence: EvidenceItem[];
  finalRisk: number;
  mitigatedRisk: number;
  riskLabel: string;
  summary: string;
  recommendedActions: string[];
  dispatchPlan: Array<{ time: string; action: string; owner: string; status: "ready" | "watch" | "hold" }>;
  topology: Array<{ name: string; kind: string; risk: number }>;
};

const riskLabels = [
  { min: 80, label: "I 级高风险" },
  { min: 65, label: "II 级较高风险" },
  { min: 45, label: "III 级关注" },
  { min: 0, label: "IV 级可控" },
];

const agentName = (id: AgentId) => agents.find((agent) => agent.id === id)?.name ?? id;

const findEvidence = (scenario: Scenario) =>
  scenario.evidenceIds
    .map((id) => evidenceBase.find((item) => item.id === id))
    .filter((item): item is EvidenceItem => Boolean(item));

const clampRisk = (score: number) => Math.max(0, Math.min(100, Math.round(score)));

const labelRisk = (score: number) => riskLabels.find((item) => score >= item.min)?.label ?? "未定级";

export function runMission(scenario: Scenario): MissionResult {
  const evidence = findEvidence(scenario);
  const criticalSignals = scenario.telemetry.filter((item) => item.level === "critical").length;
  const warningSignals = scenario.telemetry.filter((item) => item.level === "warn").length;
  const weatherPenalty = /雷雨|小雨|潮湿/.test(scenario.weather) ? 5 : 0;
  const evidenceBonus = Math.min(12, evidence.length * 3);
  const finalRisk = clampRisk(scenario.baseRisk + criticalSignals * 4 + warningSignals * 2 + weatherPenalty);
  const mitigatedRisk = clampRisk(finalRisk - 19 - evidenceBonus);

  const steps: AgentStep[] = [
    {
      id: "step-intake",
      agentId: "intake",
      title: `${agentName("intake")} 解析事件`,
      summary: `从 ${scenario.site} 的告警流中抽取 ${scenario.telemetry.length} 个关键遥测点。`,
      input: scenario.alarm,
      output: `事件被归类为「${scenario.tags.join(" / ")}」，影响负荷约 ${scenario.loadMW}MW。`,
      artifacts: ["normalized-event.json", "telemetry-snapshot"],
      confidence: 0.94,
      riskDelta: 3,
      durationMs: 820,
    },
    {
      id: "step-planner",
      agentId: "planner",
      title: `${agentName("planner")} 拆解长链任务`,
      summary: "把目标拆成证据检索、影响域推演、风险校核、处置编排和报告生成。",
      input: scenario.objective,
      output: "生成 5 段式执行计划，并设置「重要用户不停电」为硬约束。",
      artifacts: ["task-graph.yaml", "constraint-set"],
      confidence: 0.91,
      riskDelta: 2,
      durationMs: 1030,
    },
    {
      id: "step-retriever",
      agentId: "retriever",
      title: `${agentName("retriever")} 召回证据`,
      summary: `命中 ${evidence.length} 条规程、案例和外部约束。`,
      input: scenario.tags.join(", "),
      output: evidence.map((item) => item.title).join("；"),
      artifacts: ["evidence-pack.md", "source-citations"],
      confidence: average(evidence.map((item) => item.confidence)),
      riskDelta: -4,
      durationMs: 1280,
    },
    {
      id: "step-topology",
      agentId: "topology",
      title: `${agentName("topology")} 推演影响域`,
      summary: `估算 ${scenario.affectedUsers.toLocaleString("zh-CN")} 个用户和 ${scenario.loadMW}MW 负荷的受影响路径。`,
      input: scenario.constraints.join(" | "),
      output: "识别主供路径、备用路径、不可同时失电对象和可转移容量边界。",
      artifacts: ["topology-impact.svg", "load-transfer-table"],
      confidence: 0.86,
      riskDelta: 7,
      durationMs: 1510,
    },
    {
      id: "step-risk",
      agentId: "risk",
      title: `${agentName("risk")} 融合评分`,
      summary: `综合遥测异常、天气、规程和历史案例，风险由 ${scenario.baseRisk} 修正为 ${finalRisk}。`,
      input: `baseRisk=${scenario.baseRisk}; warnings=${warningSignals}; critical=${criticalSignals}`,
      output: `${labelRisk(finalRisk)}，采取处置后预计降至 ${mitigatedRisk}。`,
      artifacts: ["risk-matrix.csv", "explainable-scorecard"],
      confidence: 0.88,
      riskDelta: finalRisk - scenario.baseRisk,
      durationMs: 1360,
    },
    {
      id: "step-dispatch",
      agentId: "dispatcher",
      title: `${agentName("dispatcher")} 编排处置`,
      summary: "生成可执行动作序列，并给出回退条件。",
      input: `risk=${finalRisk}; constraints=${scenario.constraints.length}`,
      output: "优先远方复核与负荷重分配，现场操作放在天气窗口之后。",
      artifacts: ["dispatch-playbook.md", "rollback-checklist"],
      confidence: 0.84,
      riskDelta: mitigatedRisk - finalRisk,
      durationMs: 1680,
    },
    {
      id: "step-report",
      agentId: "reporter",
      title: `${agentName("reporter")} 生成一页简报`,
      summary: "输出面向调度会的摘要、证据、动作和剩余风险。",
      input: "all-agent-state",
      output: `建议按 ${labelRisk(finalRisk)} 启动处置，预计把剩余风险压降至 ${mitigatedRisk}。`,
      artifacts: ["decision-brief.pdf", "audit-trace.json"],
      confidence: 0.9,
      riskDelta: 0,
      durationMs: 740,
    },
  ];

  return {
    scenario,
    steps,
    evidence,
    finalRisk,
    mitigatedRisk,
    riskLabel: labelRisk(finalRisk),
    summary: buildSummary(scenario, finalRisk, mitigatedRisk),
    recommendedActions: buildActions(scenario),
    dispatchPlan: buildDispatchPlan(scenario),
    topology: buildTopology(scenario, finalRisk),
  };
}

function average(values: number[]) {
  if (values.length === 0) return 0.75;
  return Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2));
}

function buildSummary(scenario: Scenario, finalRisk: number, mitigatedRisk: number) {
  return `${scenario.site} 当前事件属于 ${labelRisk(finalRisk)}。系统建议先做远方交叉校核，再按约束执行负荷/路径调整，预计处置后风险可降至 ${mitigatedRisk}/100。`;
}

function buildActions(scenario: Scenario) {
  if (scenario.id === "transformer-thermal") {
    return [
      "立即核验冷却器 A 组反馈、风机电源和控制回路状态。",
      "将 10kV II 母可转移负荷分批转至 1 号主变，单批不超过 18MW。",
      "医院双电源用户保持一主一备，禁止同时切换两路电源。",
      "温度 15 分钟内未回落或升至 96°C 时，升级为现场抢修流程。",
    ];
  }

  if (scenario.id === "feeder-trip") {
    return [
      "锁定近 30 天有缺陷记录的三条分支，按用户影响从低到高拉路试送。",
      "复核零序电流残余和用户报修地址，优先排查潮湿电缆沟段。",
      "工业园区负荷保持供电，巡线安排在非生产关键窗口。",
      "若零序电流升至 25A 以上，转入故障隔离并发布用户侧通知。",
    ];
  }

  return [
    "冻结基于 SCADA 单源数据的负荷调整指令。",
    "比对远动、保护录波、电能表三源数据，保留主备通道切换报文。",
    "通知自动化与通信专业联合排查主用链路丢包。",
    "三源一致前仅发布监视告警，不触发一次设备调节。",
  ];
}

function buildDispatchPlan(scenario: Scenario): MissionResult["dispatchPlan"] {
  if (scenario.id === "transformer-thermal") {
    return [
      { time: "T+00", action: "远方核验油温、风机、负荷率三源数据", owner: "调控员", status: "ready" },
      { time: "T+08", action: "分批转移 36MW 弹性负荷", owner: "方式专责", status: "ready" },
      { time: "T+18", action: "现场检查冷却器 A 组控制回路", owner: "运维班", status: "watch" },
      { time: "T+30", action: "温度未回落则启动抢修与负荷限额", owner: "值长", status: "hold" },
    ];
  }

  if (scenario.id === "feeder-trip") {
    return [
      { time: "T+00", action: "冻结自动试送，读取残余零序趋势", owner: "配调", status: "ready" },
      { time: "T+10", action: "定位近期缺陷分支并派发巡线", owner: "运检班", status: "ready" },
      { time: "T+25", action: "分段拉路试送低影响用户支路", owner: "现场负责人", status: "watch" },
      { time: "T+45", action: "形成故障点和复电窗口建议", owner: "配网指挥", status: "hold" },
    ];
  }

  return [
    { time: "T+00", action: "暂停基于异常测点的自动调节", owner: "调控员", status: "ready" },
    { time: "T+05", action: "三源数据交叉比对", owner: "自动化专责", status: "ready" },
    { time: "T+15", action: "主备通信通道切换测试", owner: "通信班", status: "watch" },
    { time: "T+30", action: "修正采集链路并回放报文", owner: "联合处置组", status: "hold" },
  ];
}

function buildTopology(scenario: Scenario, finalRisk: number) {
  if (scenario.id === "transformer-thermal") {
    return [
      { name: "2 号主变", kind: "source", risk: finalRisk },
      { name: "10kV II 母", kind: "bus", risk: 72 },
      { name: "医院双电源", kind: "critical", risk: 68 },
      { name: "工业园负荷", kind: "load", risk: 55 },
      { name: "1 号主变备用", kind: "backup", risk: 36 },
    ];
  }

  if (scenario.id === "feeder-trip") {
    return [
      { name: "江开 143 线", kind: "source", risk: finalRisk },
      { name: "电缆分支 A", kind: "branch", risk: 66 },
      { name: "工业园支线", kind: "load", risk: 52 },
      { name: "居民环网柜", kind: "load", risk: 44 },
      { name: "备用联络", kind: "backup", risk: 33 },
    ];
  }

  return [
    { name: "SCADA 主站", kind: "source", risk: finalRisk },
    { name: "远动网关", kind: "comms", risk: 63 },
    { name: "保护录波", kind: "check", risk: 24 },
    { name: "电能表", kind: "check", risk: 22 },
    { name: "主备通道", kind: "backup", risk: 45 },
  ];
}
