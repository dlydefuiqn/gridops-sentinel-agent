import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  Cable,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GitBranch,
  Play,
  Radar,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
  Zap,
} from "lucide-react";
import { runMission, type AgentStep, type MissionResult } from "./agentEngine";
import { agents, scenarios, type AgentId, type Scenario } from "./data";

const iconByAgent: Record<AgentId, typeof BrainCircuit> = {
  intake: Radar,
  planner: BrainCircuit,
  retriever: Sparkles,
  topology: GitBranch,
  risk: AlertTriangle,
  dispatcher: Cable,
  reporter: FileText,
};

function sleep(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export default function App() {
  const [scenarioId, setScenarioId] = useState(scenarios[0].id);
  const [activeIndex, setActiveIndex] = useState(6);
  const [isRunning, setIsRunning] = useState(false);
  const runToken = useRef(0);

  const scenario = useMemo(
    () => scenarios.find((item) => item.id === scenarioId) ?? scenarios[0],
    [scenarioId],
  );

  const mission = useMemo(() => runMission(scenario), [scenario]);
  const completedSteps = mission.steps.slice(0, activeIndex + 1);
  const currentStep = mission.steps[Math.max(0, Math.min(activeIndex, mission.steps.length - 1))];

  useEffect(() => {
    runToken.current += 1;
    setActiveIndex(mission.steps.length - 1);
    setIsRunning(false);
  }, [mission.steps.length, scenarioId]);

  async function runWorkflow() {
    const token = runToken.current + 1;
    runToken.current = token;
    setIsRunning(true);
    setActiveIndex(-1);

    for (let index = 0; index < mission.steps.length; index += 1) {
      if (runToken.current !== token) return;
      await sleep(index === 0 ? 260 : 520);
      setActiveIndex(index);
    }

    setIsRunning(false);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <Zap size={26} />
          </span>
          <div>
            <h1>GridOps Sentinel</h1>
            <p>多 Agent 电网运维风险研判平台</p>
          </div>
        </div>

        <div className="topbar-stats" aria-label="当前任务概要">
          <Metric label="风险等级" value={mission.riskLabel} tone="danger" />
          <Metric label="预计压降" value={`${mission.finalRisk} → ${mission.mitigatedRisk}`} tone="ok" />
          <Metric label="影响负荷" value={`${scenario.loadMW}MW`} tone="neutral" />
        </div>
      </header>

      <main className="workspace">
        <aside className="scenario-panel panel">
          <div className="section-heading">
            <span>事件输入</span>
            <Activity size={18} />
          </div>

          <div className="scenario-list">
            {scenarios.map((item) => (
              <button
                className={`scenario-button ${item.id === scenario.id ? "selected" : ""}`}
                key={item.id}
                onClick={() => setScenarioId(item.id)}
                type="button"
              >
                <span>{item.title}</span>
                <small>{item.site}</small>
              </button>
            ))}
          </div>

          <div className="alarm-box">
            <span className="eyebrow">实时告警</span>
            <p>{scenario.alarm}</p>
          </div>

          <div className="telemetry-grid">
            {scenario.telemetry.map((item) => (
              <div className={`telemetry ${item.level}`} key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>

          <div className="constraint-list">
            <span className="eyebrow">硬约束</span>
            {scenario.constraints.map((item) => (
              <div className="constraint" key={item}>
                <ShieldCheck size={16} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </aside>

        <section className="mission-panel">
          <div className="control-strip panel">
            <div>
              <span className="eyebrow">Agent Mission</span>
              <h2>{scenario.objective}</h2>
            </div>
            <div className="control-actions">
              <button className="icon-button secondary" type="button" onClick={() => setActiveIndex(6)} title="恢复完整结果">
                <RotateCcw size={18} />
                <span>复位</span>
              </button>
              <button className="icon-button primary" type="button" onClick={runWorkflow} disabled={isRunning}>
                <Play size={18} />
                <span>{isRunning ? "运行中" : "运行工作流"}</span>
              </button>
            </div>
          </div>

          <AgentGraph mission={mission} activeIndex={activeIndex} />

          <div className="middle-grid">
            <NetworkMap mission={mission} />
            <Timeline steps={mission.steps} activeIndex={activeIndex} currentStep={currentStep} />
          </div>
        </section>

        <aside className="brief-panel panel">
          <div className="section-heading">
            <span>决策简报</span>
            <ClipboardCheck size={18} />
          </div>
          <RiskGauge score={mission.finalRisk} mitigated={mission.mitigatedRisk} label={mission.riskLabel} />
          <p className="brief-summary">{mission.summary}</p>

          <div className="action-list">
            {mission.recommendedActions.map((action, index) => (
              <div className="action" key={action}>
                <span>{index + 1}</span>
                <p>{action}</p>
              </div>
            ))}
          </div>

          <div className="evidence-stack">
            <span className="eyebrow">证据包</span>
            {mission.evidence.map((item) => (
              <article className="evidence" key={item.id}>
                <div>
                  <strong>{item.title}</strong>
                  <small>{item.source}</small>
                </div>
                <p>{item.excerpt}</p>
                <span>{Math.round(item.confidence * 100)}% confidence</span>
              </article>
            ))}
          </div>
        </aside>
      </main>

      <footer className="audit-bar">
        <TerminalSquare size={18} />
        <span>可复现实验命令：</span>
        <code>npm run agent:demo</code>
        <span>输出日志保存到</span>
        <code>artifacts/agent-run-log.txt</code>
      </footer>
    </div>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone: "danger" | "ok" | "neutral" }) {
  return (
    <div className={`metric ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function AgentGraph({ mission, activeIndex }: { mission: MissionResult; activeIndex: number }) {
  return (
    <section className="agent-graph panel" aria-label="Agent 工作流拓扑">
      {agents.map((agent, index) => {
        const Icon = iconByAgent[agent.id];
        const isDone = index <= activeIndex;
        const isCurrent = index === activeIndex;

        return (
          <div className={`agent-node ${isDone ? "done" : ""} ${isCurrent ? "current" : ""}`} key={agent.id}>
            <span className="agent-icon" style={{ "--accent": agent.accent } as CSSProperties}>
              <Icon size={20} />
            </span>
            <div>
              <strong>{agent.name}</strong>
              <small>{agent.role}</small>
            </div>
            <p>{agent.output}</p>
            <span className="agent-status">{isDone ? "done" : "queued"}</span>
          </div>
        );
      })}
      <div className="agent-rail" aria-hidden="true" />
      <span className="graph-caption">当前案例：{mission.scenario.title}</span>
    </section>
  );
}

function NetworkMap({ mission }: { mission: MissionResult }) {
  const nodePositions = [
    { x: 16, y: 52 },
    { x: 38, y: 28 },
    { x: 62, y: 34 },
    { x: 74, y: 62 },
    { x: 44, y: 72 },
  ];

  return (
    <section className="network-map panel" aria-label="影响域推演图">
      <div className="section-heading">
        <span>影响域推演</span>
        <GitBranch size={18} />
      </div>
      <svg viewBox="0 0 100 100" role="img" aria-label="电网拓扑风险图">
        <defs>
          <linearGradient id="line-hot" x1="0" x2="1">
            <stop offset="0%" stopColor="#1b998b" />
            <stop offset="100%" stopColor="#dc2626" />
          </linearGradient>
        </defs>
        <path className="grid-link hot" d="M16 52 L38 28 L62 34 L74 62 L44 72 L16 52" />
        <path className="grid-link" d="M38 28 L44 72 M62 34 L44 72" />
        {mission.topology.map((node, index) => {
          const pos = nodePositions[index];
          return (
            <g key={node.name}>
              <circle className={`grid-node ${node.kind}`} cx={pos.x} cy={pos.y} r="5.5" />
              <text x={pos.x} y={pos.y - 8}>
                {node.name}
              </text>
              <text className="risk-text" x={pos.x} y={pos.y + 12}>
                {node.risk}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="dispatch-plan">
        {mission.dispatchPlan.map((item) => (
          <div className={`dispatch ${item.status}`} key={`${item.time}-${item.action}`}>
            <strong>{item.time}</strong>
            <p>{item.action}</p>
            <span>{item.owner}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Timeline({
  steps,
  activeIndex,
  currentStep,
}: {
  steps: AgentStep[];
  activeIndex: number;
  currentStep: AgentStep;
}) {
  return (
    <section className="timeline panel" aria-label="Agent 执行日志">
      <div className="section-heading">
        <span>执行轨迹</span>
        <TerminalSquare size={18} />
      </div>
      <div className="current-step">
        <span className="eyebrow">当前输出</span>
        <h3>{currentStep.title}</h3>
        <p>{currentStep.output}</p>
      </div>
      <div className="step-list">
        {steps.map((step, index) => {
          const done = index <= activeIndex;
          return (
            <article className={`step ${done ? "done" : ""}`} key={step.id}>
              <span className="step-dot">
                {done ? <CheckCircle2 size={15} /> : index + 1}
              </span>
              <div>
                <strong>{step.title}</strong>
                <p>{step.summary}</p>
                <small>
                  {step.durationMs}ms · confidence {Math.round(step.confidence * 100)}% · risk{" "}
                  {step.riskDelta > 0 ? "+" : ""}
                  {step.riskDelta}
                </small>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function RiskGauge({ score, mitigated, label }: { score: number; mitigated: number; label: string }) {
  return (
    <div className="risk-gauge" style={{ "--score": `${score * 3.6}deg` } as CSSProperties}>
      <div className="gauge-face">
        <span>{score}</span>
        <small>{label}</small>
      </div>
      <div className="risk-legend">
        <span>处置后预计</span>
        <strong>{mitigated}</strong>
      </div>
    </div>
  );
}
