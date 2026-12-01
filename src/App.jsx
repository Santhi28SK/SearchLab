
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";
import "./App.css";

const originalNodes = [
  ["A", 80, 170], ["B", 270, 50], ["C", 270, 300],
  ["D", 470, 170], ["E", 680, 50], ["F", 680, 300],
  ["G", 870, 170], ["H", 1070, 170],
].map(([id, x, y]) => ({
  id, position: { x, y }, data: { label: id },
}));

const originalEdges = [
  ["A", "B", 2], ["A", "C", 4], ["B", "D", 3],
  ["B", "E", 7], ["C", "D", 1], ["C", "F", 5],
  ["D", "E", 2], ["D", "G", 6], ["D", "F", 4],
  ["E", "H", 3], ["F", "G", 2], ["G", "H", 1],
].map(([source, target, weight], i) => ({
  id: `edge-${i}`, source, target, type: "smoothstep",
  label: String(weight), data: { weight },
}));

function shortestPath(nodes, edges, start, goal) {
  const distance = { [start]: 0 };
  const parent = {};
  const visited = new Set();
  const queue = [{ node: start, cost: 0 }];

  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift();

    if (visited.has(current.node)) continue;
    visited.add(current.node);

    if (current.node === goal) {
      const path = [];
      let node = goal;
      while (node !== undefined) {
        path.unshift(node);
        node = parent[node];
      }
      return { path, cost: distance[goal], visited: [...visited] };
    }

    edges.forEach((edge) => {
      let neighbor;
      if (edge.source === current.node) neighbor = edge.target;
      if (edge.target === current.node) neighbor = edge.source;
      if (!neighbor || visited.has(neighbor)) return;

      const weight = Number(edge.data?.weight ?? edge.label);
      if (!Number.isFinite(weight) || weight < 0) return;

      const nextCost = current.cost + weight;
      if (distance[neighbor] === undefined || nextCost < distance[neighbor]) {
        distance[neighbor] = nextCost;
        parent[neighbor] = current.node;
        queue.push({ node: neighbor, cost: nextCost });
      }
    });
  }
  return null;
}

const quizQuestions = [
  {
    question: "What does Uniform Cost Search use to select the next node?",
    options: ["Depth of the node", "Lowest cumulative path cost", "Number of children", "Alphabetical order"],
    answer: 1,
    explanation: "UCS expands the frontier node with the smallest cumulative cost from the start."
  },
  {
    question: "Which data structure is commonly used to implement UCS efficiently?",
    options: ["Stack", " queue", "Priority queue", "Hash set"],
    answer: 2,
    explanation: "A priority queue keeps the lowest-cost frontier node ready for expansion."
  },
  {
    question: "When does UCS guarantee an optimal solution?",
    options: ["When all costs are negative", "When step costs are non-negative and the goal is selected for expansion", "When the graph has no edges", "When DFS is used"],
    answer: 1,
    explanation: "With non-negative step costs, the first goal removed from the priority queue has the minimum path cost."
  },
  {
    question: "What is the cumulative cost of a path with edge weights 2, 3 and 4?",
    options: ["7", "8", "9", "24"],
    answer: 2,
    explanation: "Add the edge weights: 2 + 3 + 4 = 9."
  },
  {
    question: "Can UCS find a cheaper path even if it has more edges?",
    options: ["Yes", "No", "Only in an unweighted graph", "Only with DFS"],
    answer: 0,
    explanation: "UCS compares total path costs, not the number of edges."
  },
  {
    question: "Which search algorithm is optimal when all step costs are equal?",
    options: ["DFS", "BFS", "Greedy search", "Hill climbing"],
    answer: 1,
    explanation: "BFS finds the shallowest path, which is also the least-cost path when every step has equal cost."
  },
];

const challengeBank = [
  {
    start: "A", goal: "D",
    edges: [["A","B",2],["A","C",4],["B","D",3],["C","D",1]],
    answer: ["A","B","D"], cost: 5,
    options: ["A → B → D (5)", "A → C → D (6)", "A → D (7)"],
  },
  {
    start: "S", goal: "G",
    edges: [["S","A",1],["S","B",5],["A","C",2],["C","G",3],["B","G",1]],
    answer: ["S","A","C","G"], cost: 6,
    options: ["S → B → G (6)", "S → A → C → G (6)", "S → A → G (8)"],
  },
  {
    start: "P", goal: "T",
    edges: [["P","Q",3],["P","R",2],["Q","T",2],["R","T",6],["Q","R",1]],
    answer: ["P","Q","T"], cost: 5,
    options: ["P → R → T (8)", "P → Q → T (5)", "P → Q → R → T (10)"],
  },
];

const initialProgress = {
  quizBest: 0,
  quizAttempts: 0,
  quizCorrect: 0,
  challengesCompleted: 0,
  challengeBest: 0,
  totalPoints: 0,
};

function GraphLab({ onRun }) {
  const [nodes, setNodes, onNodesChange] = useNodesState(originalNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(originalEdges);
  const [start, setStart] = useState("A");
  const [goal, setGoal] = useState("D");
  const [selectedNode, setSelectedNode] = useState(null);
  const [selectedEdge, setSelectedEdge] = useState(null);
  const [nodeNumber, setNodeNumber] = useState(1);
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState("Drag nodes, connect them and experiment with edge weights.");

  const clearResult = () => setResult(null);

  const connect = useCallback((params) => {
    const duplicate = edges.some(e =>
      (e.source === params.source && e.target === params.target) ||
      (e.source === params.target && e.target === params.source)
    );
    if (duplicate) {
      setMessage("These nodes are already connected.");
      return;
    }
    setEdges(current => addEdge({
      ...params, id: `edge-${Date.now()}`, type: "smoothstep",
      label: "1", data: { weight: 1 }
    }, current));
    clearResult();
    setMessage("Connection added with weight 1. Click the edge to edit it.");
  }, [edges, setEdges]);

  const addNode = () => {
    const id = `N${nodeNumber}`;
    setNodes(current => [...current, {
      id,
      position: { x: 160 + (nodeNumber % 4) * 100, y: 100 + Math.floor(nodeNumber / 4) * 100 },
      data: { label: id }
    }]);
    setNodeNumber(n => n + 1);
    clearResult();
    setMessage(`${id} added. Drag it into position.`);
  };

  const editEdge = (event, edge) => {
    event.stopPropagation();
    const value = window.prompt("Enter a positive edge weight:", String(edge.data?.weight ?? edge.label ?? 1));
    if (value === null) return;
    const weight = Number(value);
    if (!Number.isFinite(weight) || weight <= 0) {
      window.alert("Enter a positive number greater than zero.");
      return;
    }
    setEdges(current => current.map(e => e.id === edge.id
      ? { ...e, label: String(weight), data: { ...e.data, weight } } : e));
    clearResult();
  };

  const deleteSelected = () => {
    if (selectedNode) {
      if (selectedNode.id === start || selectedNode.id === goal) {
        window.alert("Choose a different start or goal before deleting this node.");
        return;
      }
      setNodes(current => current.filter(n => n.id !== selectedNode.id));
      setEdges(current => current.filter(e => e.source !== selectedNode.id && e.target !== selectedNode.id));
      setSelectedNode(null);
    } else if (selectedEdge) {
      setEdges(current => current.filter(e => e.id !== selectedEdge.id));
      setSelectedEdge(null);
    }
    clearResult();
  };

  const run = () => {
    const found = shortestPath(nodes, edges, start, goal);
    setResult(found);
    setMessage(found ? `Optimal path found with total cost ${found.cost}.` : "No path exists between these nodes.");
    if (found) onRun();
  };

  const reset = () => {
    setNodes(originalNodes);
    setEdges(originalEdges);
    setStart("A");
    setGoal("D");
    setNodeNumber(1);
    setResult(null);
    setMessage("Original graph restored.");
  };

  const pathEdges = result?.path || [];
  const displayEdges = useMemo(() => edges.map(edge => {
    const inPath = pathEdges.some((node, i) =>
      i < pathEdges.length - 1 &&
      ((edge.source === node && edge.target === pathEdges[i + 1]) ||
       (edge.target === node && edge.source === pathEdges[i + 1]))
    );
    return { ...edge, className: inPath ? "path-edge" : "" };
  }), [edges, result]);

  const displayNodes = useMemo(() => nodes.map(node => ({
    ...node,
    className: pathEdges.includes(node.id) ? "path-node" : ""
  })), [nodes, result]);

  return (
    <div className="graph-layout">
      <section className="graph-main">
        <div className="toolbar">
          <button onClick={addNode}>＋ Add Node</button>
          <button className="secondary" onClick={deleteSelected}>Delete Selected</button>
          <button className="secondary" onClick={reset}>Reset Graph</button>
        </div>
        <div className="flow-wrapper">
          <ReactFlow
            nodes={displayNodes}
            edges={displayEdges}
            onNodesChange={changes => { onNodesChange(changes); clearResult(); }}
            onEdgesChange={changes => { onEdgesChange(changes); clearResult(); }}
            onConnect={connect}
            onEdgeClick={editEdge}
            onNodeClick={(_, node) => setSelectedNode(node)}
            onPaneClick={() => { setSelectedNode(null); setSelectedEdge(null); }}
            onSelectionChange={({ edges: selected }) => setSelectedEdge(selected[0] || null)}
            fitView
            deleteKeyCode={["Backspace", "Delete"]}
          >
            <Background />
            <MiniMap />
            <Controls />
          </ReactFlow>
        </div>
        <p className="feedback">{message}</p>
      </section>

      <aside className="side-panel">
        <h3>UCS Controls</h3>
        <label>Start Node</label>
        <select value={start} onChange={e => { setStart(e.target.value); clearResult(); }}>
          {nodes.map(n => <option key={n.id}>{n.id}</option>)}
        </select>
        <label>Goal Node</label>
        <select value={goal} onChange={e => { setGoal(e.target.value); clearResult(); }}>
          {nodes.map(n => <option key={n.id}>{n.id}</option>)}
        </select>
        <button className="primary full" onClick={run}>Run Uniform Cost Search</button>
        {result && <div className="result-card">
          <strong>Optimal Path</strong>
          <p>{result.path.join(" → ")}</p>
          <strong>Total Cost: {result.cost}</strong>
          <p>Expanded: {result.visited.join(", ")}</p>
        </div>}
        <p className="hint">Drag nodes to reposition. Drag from one node handle to another to connect. Click an edge to edit its weight.</p>
      </aside>
    </div>
  );
}

function ChallengeMode({ onComplete }) {
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState("");
  const [feedback, setFeedback] = useState("");
  const challenge = challengeBank[index];
  const check = () => {
    if (!choice) return;
    const correct = choice === challenge.options.find(option =>
      option.startsWith(challenge.answer.join(" → "))
    );
    if (correct) {
      setFeedback(`Correct! The minimum cost is ${challenge.cost}. +20 points`);
      onComplete();
    } else {
      setFeedback(`Not quite. The optimal path is ${challenge.answer.join(" → ")} with cost ${challenge.cost}.`);
    }
  };
  const next = () => {
    setIndex(i => (i + 1) % challengeBank.length);
    setChoice("");
    setFeedback("");
  };

  return (
    <section className="learning-card">
      <span className="eyebrow">CHALLENGE {index + 1} / {challengeBank.length}</span>
      <h2>Find the least-cost path</h2>
      <p>Start at <b>{challenge.start}</b> and reach <b>{challenge.goal}</b>. Choose the path with the lowest cumulative cost.</p>
      <div className="challenge-edges">
        {challenge.edges.map(([a,b,w],i) => <span key={i}>{a} — {b} <b>{w}</b></span>)}
      </div>
      <div className="option-list">
        {challenge.options.map(option => (
          <button key={option} className={choice === option ? "chosen" : ""} onClick={() => { setChoice(option); setFeedback(""); }}>
            {option}
          </button>
        ))}
      </div>
      <div className="action-row">
        <button className="primary" onClick={check}>Check Answer</button>
        <button className="secondary" onClick={next}>Next Challenge</button>
      </div>
      {feedback && <p className="feedback">{feedback}</p>}
    </section>
  );
}

function KnowledgeQuiz({ onAnswer }) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const question = quizQuestions[questionIndex];

  const submit = () => {
    if (selected === null || submitted) return;
    const correct = selected === question.answer;
    if (correct) setScore(s => s + 1);
    onAnswer(correct);
    setSubmitted(true);
  };

  const next = () => {
    setQuestionIndex(i => (i + 1) % quizQuestions.length);
    setSelected(null);
    setSubmitted(false);
  };

  return (
    <section className="learning-card">
      <span className="eyebrow">KNOWLEDGE QUIZ · QUESTION {questionIndex + 1} / {quizQuestions.length}</span>
      <h2>{question.question}</h2>
      <div className="option-list">
        {question.options.map((option, i) => (
          <button key={option} disabled={submitted}
            className={`${selected === i ? "chosen" : ""} ${submitted && i === question.answer ? "correct" : ""} ${submitted && selected === i && i !== question.answer ? "incorrect" : ""}`}
            onClick={() => setSelected(i)}>
            {option}
          </button>
        ))}
      </div>
      <div className="action-row">
        {!submitted
          ? <button className="primary" onClick={submit} disabled={selected === null}>Submit Answer</button>
          : <button className="primary" onClick={next}>Next Question</button>}
      </div>
      {submitted && <div className="explanation">
        <b>{selected === question.answer ? "Correct!" : "Incorrect."}</b>
        <p>{question.explanation}</p>
      </div>}
      <p className="hint">Correct answers in this session: {score}</p>
    </section>
  );
}

function ProgressDashboard({ progress }) {
  const accuracy = progress.quizAttempts
    ? Math.round(progress.quizCorrect / progress.quizAttempts * 100) : 0;
  return (
    <section className="progress-grid">
      <div className="stat-card"><span>Total Points</span><strong>{progress.totalPoints}</strong></div>
      <div className="stat-card"><span>Challenges Completed</span><strong>{progress.challengesCompleted}</strong></div>
      <div className="stat-card"><span>Quiz Accuracy</span><strong>{accuracy}%</strong></div>
      <div className="stat-card"><span>Best Quiz Score</span><strong>{progress.quizBest}</strong></div>
      <div className="learning-card wide">
        <h2>Your Learning Progress</h2>
        <p>Keep practising graph problems and reviewing the explanations to strengthen your understanding of Uniform Cost Search.</p>
        <div className="progress-track"><div style={{ width: `${accuracy}%` }} /></div>
        <p className="hint">Quiz accuracy: {accuracy}%</p>
      </div>
    </section>
  );
}

function AdvancedLab() {
  const [activeTab, setActiveTab] = useState("Graph Lab");
  const [progress, setProgress] = useState(() => {
    try {
      return { ...initialProgress, ...JSON.parse(localStorage.getItem("searchlab-level5-progress") || "{}") };
    } catch {
      return initialProgress;
    }
  });

  useEffect(() => {
    localStorage.setItem("searchlab-level5-progress", JSON.stringify(progress));
  }, [progress]);

  const completeChallenge = () => setProgress(p => ({
    ...p,
    challengesCompleted: p.challengesCompleted + 1,
    challengeBest: Math.max(p.challengeBest, 20),
    totalPoints: p.totalPoints + 20,
  }));

  const recordQuizAnswer = correct => setProgress(p => ({
    ...p,
    quizAttempts: p.quizAttempts + 1,
    quizCorrect: p.quizCorrect + (correct ? 1 : 0),
    quizBest: Math.max(p.quizBest, p.quizCorrect + (correct ? 1 : 0)),
    totalPoints: p.totalPoints + (correct ? 10 : 0),
  }));

  const tabs = ["Graph Lab", "Challenge Mode", "Knowledge Quiz", "Progress"];

  return (
    <main className="app-shell">
      <header className="app-header">
        <div>
          <div className="brand-mark">SEARCHLAB <span>LEVEL 05</span></div>
          <h1>Advanced Learning Lab</h1>
          <p>Explore. Experiment. Challenge yourself. Master Uniform Cost Search.</p>
        </div>
        <div className="header-score"><span>YOUR POINTS</span><strong>{progress.totalPoints}</strong></div>
      </header>

      <nav className="main-tabs">
        {tabs.map(tab => <button key={tab} className={activeTab === tab ? "active" : ""} onClick={() => setActiveTab(tab)}>{tab}</button>)}
      </nav>

      {activeTab === "Graph Lab" && <GraphLab onRun={() => {}} />}
      {activeTab === "Challenge Mode" && <ChallengeMode onComplete={completeChallenge} />}
      {activeTab === "Knowledge Quiz" && <KnowledgeQuiz onAnswer={recordQuizAnswer} />}
      {activeTab === "Progress" && <ProgressDashboard progress={progress} />}

      <footer>SEARCHLAB · Interactive Uniform Cost Search Learning Laboratory · Level 05</footer>
    </main>
  );
}

export default function App() {
  return <ReactFlowProvider><AdvancedLab /></ReactFlowProvider>;
}
