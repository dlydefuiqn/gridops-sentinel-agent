export type AgentId =
  | "intake"
  | "planner"
  | "retriever"
  | "topology"
  | "risk"
  | "dispatcher"
  | "reporter";

export type AgentDefinition = {
  id: AgentId;
  name: string;
  role: string;
  accent: string;
  output: string;
};

export type EvidenceItem = {
  id: string;
  source: string;
  title: string;
  excerpt: string;
  confidence: number;
};

export type Scenario = {
  id: string;
  title: string;
  site: string;
  alarm: string;
  objective: string;
  painPoint: string;
  baseRisk: number;
  affectedUsers: number;
  loadMW: number;
  weather: string;
  tags: string[];
  telemetry: Array<{ label: string; value: string; level: "ok" | "warn" | "critical" }>;
  constraints: string[];
  evidenceIds: string[];
};

export const agents: AgentDefinition[] = [
  {
    id: "intake",
    name: "Intake Agent",
    role: "告警标准化",
    accent: "#1b998b",
    output: "把原始告警、遥测和班组备注转成统一事件对象。",
  },
  {
    id: "planner",
    name: "Planner Agent",
    role: "长链任务规划",
    accent: "#4f46e5",
    output: "拆解检索、拓扑、风险、派单和报告五条子任务。",
  },
  {
    id: "retriever",
    name: "RAG Agent",
    role: "规程/历史案例检索",
    accent: "#0f766e",
    output: "召回运规条款、缺陷记录和同类处置案例。",
  },
  {
    id: "topology",
    name: "Topology Agent",
    role: "影响域推演",
    accent: "#b45309",
    output: "沿间隔、母线、保护和负荷路径估算影响范围。",
  },
  {
    id: "risk",
    name: "Risk Judge Agent",
    role: "风险校核",
    accent: "#dc2626",
    output: "融合温度、负荷、保护动作和天气给出风险评分。",
  },
  {
    id: "dispatcher",
    name: "Dispatch Agent",
    role: "处置编排",
    accent: "#2563eb",
    output: "生成班组动作、停电窗口和回退策略。",
  },
  {
    id: "reporter",
    name: "Report Agent",
    role: "可提交报告",
    accent: "#7c3aed",
    output: "压缩为调度会可读的一页式决策简报。",
  },
];

export const evidenceBase: EvidenceItem[] = [
  {
    id: "rule-transformer-thermal",
    source: "运行规程 / 主变热稳定",
    title: "油温升高与负荷率联动预警",
    excerpt:
      "当顶层油温持续上升且负荷率超过 85% 时，应优先核验冷却系统、环境温度和负荷转移条件。",
    confidence: 0.92,
  },
  {
    id: "case-cooling-failure",
    source: "历史缺陷库 / 2025-08",
    title: "冷却器控制回路接点松动导致温升",
    excerpt:
      "同类站点曾出现风机回路接点虚接，温度告警前 20 分钟出现负荷波动和风机启停不一致。",
    confidence: 0.87,
  },
  {
    id: "rule-dispatch-window",
    source: "调度操作票规则",
    title: "带负荷转移前置校核",
    excerpt:
      "涉及母线和主变负荷转移时，需要完成潮流越限、保护定值和重要用户影响三项校核。",
    confidence: 0.9,
  },
  {
    id: "weather-thunderstorm",
    source: "气象联动服务",
    title: "雷雨天气提高外绝缘与通信中断风险",
    excerpt:
      "短时强对流会增加保护误动、通信闪断和现场作业安全风险，应提高远方复核权重。",
    confidence: 0.81,
  },
  {
    id: "case-feeder-trip",
    source: "馈线跳闸案例库",
    title: "单相接地后的自动重合闸判据",
    excerpt:
      "重合闸成功但零序电流残余偏高时，应复核分支线路和用户侧电缆接头。",
    confidence: 0.84,
  },
  {
    id: "rule-comms-fallback",
    source: "二次设备运维手册",
    title: "通信异常时的双通道核验",
    excerpt:
      "调度数据异常应先交叉比对远动、保护和现场视频，避免把采集误差当作一次设备故障。",
    confidence: 0.89,
  },
];

export const scenarios: Scenario[] = [
  {
    id: "transformer-thermal",
    title: "主变油温异常与负荷高峰叠加",
    site: "220kV 云湖变",
    alarm: "2 号主变顶层油温 93.8°C，10 分钟内上升 4.1°C，负荷率 91%。",
    objective: "在不断供重要用户的前提下，给出风险等级、核验步骤和负荷转移方案。",
    painPoint:
      "传统处置依赖调度员人工翻规程、查历史缺陷、问现场班组，容易在高峰负荷下遗漏冷却、保护和重要用户约束。",
    baseRisk: 74,
    affectedUsers: 42600,
    loadMW: 183,
    weather: "闷热，局部雷雨，环境温度 34°C",
    tags: ["主变", "热稳定", "负荷转移", "重要用户"],
    telemetry: [
      { label: "顶层油温", value: "93.8°C", level: "critical" },
      { label: "负荷率", value: "91%", level: "critical" },
      { label: "冷却器反馈", value: "A 组异常", level: "warn" },
      { label: "保护动作", value: "未启动", level: "ok" },
    ],
    constraints: [
      "医院双电源用户不可同时失电",
      "10kV II 母负荷转移不得超过 70MW",
      "雷雨窗口内减少现场倒闸操作",
    ],
    evidenceIds: [
      "rule-transformer-thermal",
      "case-cooling-failure",
      "rule-dispatch-window",
      "weather-thunderstorm",
    ],
  },
  {
    id: "feeder-trip",
    title: "10kV 馈线跳闸后重合成功但残余异常",
    site: "110kV 江北变",
    alarm: "10kV 江开 143 线零序电流残余 18A，重合闸成功后 6 分钟仍未回落。",
    objective: "判断是否需要拉路巡线，并给出用户影响最小的排查顺序。",
    painPoint:
      "馈线异常涉及分支多、用户多，人工判断经常只能凭经验排序，缺少对历史跳闸和拓扑影响的统一推理。",
    baseRisk: 61,
    affectedUsers: 12800,
    loadMW: 31,
    weather: "小雨，电缆沟潮湿",
    tags: ["馈线", "零序", "重合闸", "巡线"],
    telemetry: [
      { label: "零序电流", value: "18A", level: "warn" },
      { label: "重合闸", value: "成功", level: "ok" },
      { label: "电压偏差", value: "1.9%", level: "ok" },
      { label: "用户报修", value: "3 起", level: "warn" },
    ],
    constraints: [
      "工业园区 14:00 前不可长时间停电",
      "优先排查近 30 天有缺陷记录分支",
      "巡线人员需避开积水路段",
    ],
    evidenceIds: ["case-feeder-trip", "rule-dispatch-window"],
  },
  {
    id: "comms-drift",
    title: "远动数据漂移疑似通信链路异常",
    site: "500kV 南浦站",
    alarm: "SCADA 有功读数阶跃 38MW，但保护录波与电能表无对应变化。",
    objective: "区分一次设备真实波动和通信采集异常，避免误调负荷。",
    painPoint:
      "通信、远动、保护三套数据口径不一致时，人工排查链路长、跨专业协同慢，容易触发错误调度。",
    baseRisk: 54,
    affectedUsers: 0,
    loadMW: 420,
    weather: "晴，通信机房温度正常",
    tags: ["SCADA", "通信", "数据质量", "误调风险"],
    telemetry: [
      { label: "SCADA 阶跃", value: "+38MW", level: "warn" },
      { label: "保护录波", value: "无波动", level: "ok" },
      { label: "电能表", value: "无波动", level: "ok" },
      { label: "主备链路", value: "主用丢包 7%", level: "warn" },
    ],
    constraints: [
      "未完成三源校核前不得执行负荷调整",
      "保留主备通道切换前后报文",
      "通知自动化与通信双专业到场",
    ],
    evidenceIds: ["rule-comms-fallback", "rule-dispatch-window"],
  },
];
