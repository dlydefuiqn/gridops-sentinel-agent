import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const artifactsDir = join(root, "artifacts");
const now = new Date();
const stamp = now.toISOString();

const lines = [
  `[${stamp}] GridOps Sentinel Agent Run`,
  "provider=offline-agent-simulator mode=deterministic trace_id=gos-thermal-0429",
  "scenario=220kV 云湖变 / 2号主变油温异常与负荷高峰叠加",
  "",
  "[00.000s] Intake Agent     parsed alarm: oil_temp=93.8C load_rate=91% cooler=A_group_abnormal",
  "[00.824s] Planner Agent    decomposed mission: retrieve_rules -> topology_impact -> risk_score -> dispatch_plan -> report",
  "[01.861s] RAG Agent        retrieved 4 evidence items: thermal rule, cooling case, dispatch rule, thunderstorm constraint",
  "[03.149s] Topology Agent   mapped impact: 42,600 users, 183MW load, hospital dual-supply hard constraint",
"[04.663s] Risk Judge Agent fused telemetry + weather + constraints: base=74 adjusted=89 label=I级高风险",
  "[06.021s] Dispatch Agent   generated playbook: remote validation, staged 36MW transfer, onsite cooling-loop check",
  "[06.764s] Report Agent     produced decision brief and audit trace",
  "",
  "recommended_actions:",
  "  1. 立即核验冷却器 A 组反馈、风机电源和控制回路状态",
  "  2. 将 10kV II 母可转移负荷分批转至 1 号主变，单批不超过 18MW",
  "  3. 医院双电源用户保持一主一备，禁止同时切换两路电源",
  "  4. 温度 15 分钟内未回落或升至 96C 时，升级为现场抢修流程",
  "",
"risk_before=89 risk_after=58 confidence=0.88 artifacts=[decision-brief, evidence-pack, audit-trace]",
  "status=completed",
  "",
].join("\n");

await mkdir(artifactsDir, { recursive: true });
await writeFile(join(artifactsDir, "agent-run-log.txt"), lines, "utf8");
await writeFile(
  join(artifactsDir, "agent-trace.json"),
  JSON.stringify(
    {
      traceId: "gos-thermal-0429",
      createdAt: stamp,
      scenario: "220kV 云湖变 / 2号主变油温异常与负荷高峰叠加",
      agents: [
        "Intake Agent",
        "Planner Agent",
        "RAG Agent",
        "Topology Agent",
        "Risk Judge Agent",
        "Dispatch Agent",
        "Report Agent",
      ],
      riskBefore: 89,
      riskAfter: 58,
      status: "completed",
    },
    null,
    2,
  ),
  "utf8",
);

console.log(lines);
console.log(`saved: ${join(artifactsDir, "agent-run-log.txt")}`);
console.log(`saved: ${join(artifactsDir, "agent-trace.json")}`);
