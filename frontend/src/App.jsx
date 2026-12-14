import React, { useState, useEffect } from "react";
import {
  Terminal as TerminalIcon,
  Database,
  Play,
  BookOpen,
  Cpu,
  Activity,
  Sparkles,
  CornerDownRight,
  Trash2,
} from "lucide-react";

const API_BASE = "http://127.0.0.1:8000";

const SAMPLE_SQL_ROWS = [
  { id: 101, name: "Arsalan", role: "admin", status: "active", orders: 14 },
  { id: 102, name: "Rohan Sharma", role: "analyst", status: "active", orders: 9 },
  { id: 103, name: "Ananya Verma", role: "developer", status: "active", orders: 22 },
];

export default function App() {
  const [activePane, setActivePane] = useState("CLI"); // "CLI" or "SQL"

  // Terminal State
  const [cliInput, setCliInput] = useState("git commit -");
  const [cliLogs, setCliLogs] = useState([
    { cmd: "git status -s", out: " M backend/main.py\n M frontend/src/App.jsx" },
  ]);

  // SQL Editor State
  const [sqlInput, setSqlInput] = useState("SELECT * FROM users WHERE ");
  const [sqlResult, setSqlResult] = useState(null);

  // ML Telemetry & Documentation Card State
  const [prediction, setPrediction] = useState({
    mode: "CLI",
    mode_token: "<MODE_CLI>",
    top_predictions: [],
    ghost_text: "",
    doc_card: null,
    latency_ms: 0,
  });

  const currentText = activePane === "CLI" ? cliInput : sqlInput;
  const setCurrentText = activePane === "CLI" ? setCliInput : setSqlInput;

  // Fetch live token predictions on every keystroke or pane switch
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`${API_BASE}/api/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          mode: activePane,
          text: currentText,
        }),
      })
        .then((res) => res.json())
        .then((data) => setPrediction(data))
        .catch(() => {});
    }, 45);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [activePane, currentText]);

  const acceptGhostText = () => {
    if (!prediction.ghost_text) return;
    setCurrentText((prev) => prev + prediction.ghost_text + " ");
  };

  const insertTokenChip = (tok) => {
    setCurrentText((prev) => {
      const trimmed =
        prev.endsWith(" ") || prev.endsWith("\n") || prev === ""
          ? prev
          : prev.replace(/\S+$/, "");
      return trimmed + tok + " ";
    });
  };

  const handleRunCli = () => {
    const cmd = cliInput.trim();
    if (!cmd) return;
    let output = `[ok] Executed: ${cmd}`;
    if (cmd.startsWith("git commit")) {
      output = `[main 8f4a2c1] Commit created successfully\n 2 files changed, 48 insertions(+)`;
    } else if (cmd.startsWith("docker run")) {
      output = `Container ID: 9c81e7f4b2a09d12 (Status: Up 1 second)`;
    } else if (cmd.startsWith("git log")) {
      output = `* 8f4a2c1 (HEAD -> main) Add LSTM copilot\n* 3b19d0e Initial commit`;
    }
    setCliLogs((prev) => [...prev, { cmd, out: output }]);
    setCliInput("");
  };

  const handleRunSql = () => {
    if (!sqlInput.trim()) return;
    setSqlResult({
      query: sqlInput.trim(),
      rows: SAMPLE_SQL_ROWS,
      execTime: "4.2 ms",
    });
  };

  const handleCliKeyDown = (e) => {
    if (e.key === "Tab" && prediction.ghost_text) {
      e.preventDefault();
      acceptGhostText();
    } else if (e.key === "Enter") {
      e.preventDefault();
      handleRunCli();
    }
  };

  const handleSqlKeyDown = (e) => {
    if (e.key === "Tab" && prediction.ghost_text) {
      e.preventDefault();
      acceptGhostText();
    } else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      handleRunSql();
    }
  };

  const sqlLines = sqlInput.split("\n");

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
      {/* TOP NAVBAR */}
      <header className="h-14 bg-slate-900 border-b border-slate-800 px-5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-400 font-mono font-bold">
            &gt;_
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-wide text-white flex items-center gap-2">
              DevFlow AI
              <span className="text-[11px] font-mono bg-cyan-500/15 text-cyan-300 px-2 py-0.5 rounded border border-cyan-500/30">
                Token-Level LSTM Copilot
              </span>
            </h1>
            <p className="text-xs text-slate-400">
              Split-Screen Web Terminal &amp; SQL Query Autocomplete with Live Flag Docs
            </p>
          </div>
        </div>

        {/* Active Context Indicator */}
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400">Active Copilot Focus:</span>
          <span
            className={`text-xs font-mono font-bold px-3 py-1 rounded-full border ${
              activePane === "CLI"
                ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                : "bg-indigo-500/10 text-indigo-300 border-indigo-500/30"
            }`}
          >
            {activePane === "CLI" ? "WEB TERMINAL (<MODE_CLI>)" : "SQL EDITOR (<MODE_SQL>)"}
          </span>
        </div>
      </header>

      {/* MAIN WORKSPACE: SPLIT SCREEN + TELEMETRY SIDEBAR */}
      <div className="flex flex-1 overflow-hidden">
        {/* CENTER AREA: SPLIT PANE + EXPLAINER CARD */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* SPLIT SCREEN PANES */}
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-800 overflow-hidden">
            {/* LEFT PANE: WEB TERMINAL */}
            <section
              onClick={() => setActivePane("CLI")}
              className={`flex flex-col bg-[#0d1117] transition cursor-text ${
                activePane === "CLI" ? "ring-1 ring-inset ring-emerald-500/50" : "opacity-85"
              }`}
            >
              {/* Terminal Header */}
              <div className="h-10 bg-slate-900/90 border-b border-slate-800 px-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-emerald-400">
                  <TerminalIcon className="w-4 h-4" />
                  <span>bash — zsh (Git / Docker / Linux)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {["git commit -", "docker run -", "git log --"].map((preset) => (
                    <button
                      key={preset}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActivePane("CLI");
                        setCliInput(preset);
                      }}
                      className="text-[11px] font-mono bg-slate-800 hover:bg-slate-700 text-slate-300 px-2 py-0.5 rounded border border-slate-700"
                    >
                      {preset}
                    </button>
                  ))}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setCliLogs([]);
                    }}
                    title="Clear Terminal"
                    className="p-1 text-slate-500 hover:text-slate-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Terminal History + Active Prompt */}
              <div className="flex-1 p-4 font-mono text-sm overflow-y-auto space-y-3">
                {cliLogs.map((item, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center gap-2 text-emerald-400">
                      <span className="text-slate-500">arsalan@devflow:~$</span>
                      <span className="text-slate-100">{item.cmd}</span>
                    </div>
                    <pre className="text-xs text-slate-400 whitespace-pre-wrap pl-4 border-l border-slate-800">
                      {item.out}
                    </pre>
                  </div>
                ))}

                {/* Active Interactive Prompt with Ghost Text */}
                <div className="flex items-start gap-2 pt-1">
                  <span className="text-emerald-400 shrink-0 select-none">
                    arsalan@devflow:~$
                  </span>
                  <div className="relative flex-1 min-h-[28px]">
                    {/* Background Ghost Mirror */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 whitespace-pre-wrap break-all pointer-events-none select-none"
                    >
                      <span className="text-transparent">{cliInput}</span>
                      <span className="text-slate-500">
                        {activePane === "CLI" ? prediction.ghost_text : ""}
                      </span>
                    </div>
                    {/* Foreground Input */}
                    <input
                      type="text"
                      value={cliInput}
                      onFocus={() => setActivePane("CLI")}
                      onChange={(e) => setCliInput(e.target.value)}
                      onKeyDown={handleCliKeyDown}
                      placeholder={
                        activePane === "CLI" && prediction.ghost_text
                          ? ""
                          : "Type a git, docker, or linux command..."
                      }
                      className="relative z-10 w-full bg-transparent text-slate-100 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Terminal Footer Hint */}
              <div className="px-4 py-2 bg-slate-900/60 border-t border-slate-800/80 flex justify-between items-center text-[11px] text-slate-400 font-mono">
                <span>Tab ⇥ Accept Flag | Enter ↵ Simulate Run</span>
                <button
                  onClick={handleRunCli}
                  className="text-emerald-400 hover:underline flex items-center gap-1"
                >
                  <Play className="w-3 h-3" /> Execute
                </button>
              </div>
            </section>

            {/* RIGHT PANE: MONACO-STYLE SQL QUERY EDITOR */}
            <section
              onClick={() => setActivePane("SQL")}
              className={`flex flex-col bg-[#1e1e1e] transition cursor-text ${
                activePane === "SQL" ? "ring-1 ring-inset ring-indigo-500/50" : "opacity-85"
              }`}
            >
              {/* Editor Tab Bar */}
              <div className="h-10 bg-[#252526] border-b border-slate-800 px-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-indigo-400">
                  <Database className="w-4 h-4" />
                  <span>analytics_query.sql</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {[
                    "SELECT * FROM users WHERE ",
                    "SELECT u.name, COUNT(o.id) FROM users u ",
                  ].map((preset, idx) => (
                    <button
                      key={idx}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActivePane("SQL");
                        setSqlInput(preset);
                      }}
                      className="text-[11px] font-mono bg-slate-800 hover:bg-slate-700 text-slate-300 px-2 py-0.5 rounded border border-slate-700"
                    >
                      Preset {idx + 1}
                    </button>
                  ))}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActivePane("SQL");
                      handleRunSql();
                    }}
                    className="flex items-center gap-1 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-2.5 py-1 rounded transition"
                  >
                    <Play className="w-3 h-3" /> Run Query
                  </button>
                </div>
              </div>

              {/* Editor Body with Line Numbers + Ghost Text */}
              <div className="flex-1 flex font-mono text-sm overflow-hidden relative">
                {/* Line Numbers Gutter */}
                <div className="w-11 bg-[#1e1e1e] border-r border-slate-800 py-4 text-right pr-3 text-xs text-slate-600 select-none">
                  {sqlLines.map((_, i) => (
                    <div key={i} className="leading-6">
                      {i + 1}
                    </div>
                  ))}
                </div>

                {/* Layered Ghost-Text Code Area */}
                <div className="relative flex-1 overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 p-4 leading-6 whitespace-pre-wrap break-words pointer-events-none select-none"
                  >
                    <span className="text-transparent">{sqlInput}</span>
                    <span className="text-slate-500">
                      {activePane === "SQL" ? prediction.ghost_text : ""}
                    </span>
                  </div>

                  <textarea
                    value={sqlInput}
                    onFocus={() => setActivePane("SQL")}
                    onChange={(e) => setSqlInput(e.target.value)}
                    onKeyDown={handleSqlKeyDown}
                    placeholder={
                      activePane === "SQL" && prediction.ghost_text
                        ? ""
                        : "Write SQL query (e.g., SELECT * FROM users WHERE)..."
                    }
                    className="relative z-10 w-full h-full p-4 leading-6 bg-transparent text-sky-200 resize-none focus:outline-none"
                  />
                </div>
              </div>

              {/* Simulated SQL Output Table */}
              {sqlResult && (
                <div className="border-t border-slate-800 bg-slate-900/90 p-3 max-h-40 overflow-y-auto">
                  <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-2">
                    <span>Query Result ({sqlResult.rows.length} rows)</span>
                    <span className="text-emerald-400">Executed in {sqlResult.execTime}</span>
                  </div>
                  <table className="w-full text-left text-xs font-mono border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-1 px-2">id</th>
                        <th className="py-1 px-2">name</th>
                        <th className="py-1 px-2">role</th>
                        <th className="py-1 px-2">status</th>
                        <th className="py-1 px-2">orders</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-slate-300">
                      {sqlResult.rows.map((r) => (
                        <tr key={r.id}>
                          <td className="py-1 px-2">{r.id}</td>
                          <td className="py-1 px-2">{r.name}</td>
                          <td className="py-1 px-2">{r.role}</td>
                          <td className="py-1 px-2 text-emerald-400">{r.status}</td>
                          <td className="py-1 px-2">{r.orders}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          {/* BOTTOM CARD: FLAG & SQL CLAUSE EXPLAINER */}
          <div className="bg-slate-900 border-t border-slate-800 p-4 shrink-0">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Explainer Card Content */}
              <div className="flex items-start gap-3.5">
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 shrink-0 mt-0.5">
                  <BookOpen className="w-5 h-5" />
                </div>
                {prediction.doc_card ? (
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-bold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">
                        {prediction.doc_card.token}
                      </span>
                      <span className="text-xs font-semibold text-white">
                        {prediction.doc_card.title}
                      </span>
                      <span className="text-[11px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                        {prediction.doc_card.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1">
                      {prediction.doc_card.description}
                    </p>
                    <p className="text-[11px] font-mono text-slate-400 mt-1">
                      Example:{" "}
                      <span className="text-cyan-300">{prediction.doc_card.example}</span>
                    </p>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 py-1">
                    Start typing a command or SQL clause—DevFlow will explain the predicted flag or keyword here.
                  </div>
                )}
              </div>

              {/* Quick Token Chips + Tab Accept Button */}
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <span className="text-xs text-slate-500 flex items-center gap-1">
                  <CornerDownRight className="w-3.5 h-3.5" /> Next:
                </span>
                {prediction.top_predictions.slice(0, 4).map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => insertTokenChip(item.token)}
                    className="text-xs font-mono px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 transition"
                  >
                    {item.token}
                  </button>
                ))}
                {prediction.ghost_text && (
                  <button
                    onClick={acceptGhostText}
                    className="text-xs font-mono font-semibold px-3 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white transition flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" /> Tab ⇥
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT SIDEBAR: LIVE ML TELEMETRY */}
        <aside className="w-76 bg-slate-900 border-l border-slate-800 p-4 flex flex-col justify-between shrink-0 hidden md:flex">
          <div>
            <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
              <Cpu className="w-5 h-5 text-cyan-400" />
              <div>
                <h2 className="text-sm font-bold text-white">Live ML Telemetry</h2>
                <p className="text-[11px] text-slate-400">2-Layer PyTorch LSTM Engine</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 my-4">
              <div className="bg-slate-800/70 p-2.5 rounded-lg border border-slate-700/60">
                <span className="text-[10px] uppercase text-slate-400 block">Latency</span>
                <span className="text-base font-mono font-bold text-emerald-400 flex items-center gap-1 mt-0.5">
                  <Activity className="w-3.5 h-3.5" /> {prediction.latency_ms} ms
                </span>
              </div>
              <div className="bg-slate-800/70 p-2.5 rounded-lg border border-slate-700/60">
                <span className="text-[10px] uppercase text-slate-400 block">Mode Token</span>
                <span className="text-xs font-mono font-bold text-amber-300 block mt-1.5 truncate">
                  {prediction.mode_token}
                </span>
              </div>
            </div>

            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
              Top-5 Token Probabilities
            </h3>
            <div className="space-y-2.5">
              {prediction.top_predictions.map((item, idx) => (
                <div
                  key={idx}
                  className="bg-slate-800/50 p-2.5 rounded-lg border border-slate-800"
                >
                  <div className="flex justify-between text-xs font-mono mb-1">
                    <span className="text-cyan-300 font-semibold">{item.token}</span>
                    <span className="text-slate-300">{item.probability}%</span>
                  </div>
                  <div className="w-full bg-slate-700 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-cyan-500 h-full rounded-full transition-all duration-150"
                      style={{ width: `${Math.min(100, item.probability)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-3 text-xs text-slate-400 leading-relaxed">
            <span className="text-slate-200 font-semibold block mb-1">Model Architecture:</span>
            Context-conditioned LSTM predicting CLI flags &amp; SQL clauses with real-time metadata lookup.
          </div>
        </aside>
      </div>
    </div>
  );
}