
import { useCallback, useEffect, useState } from "react";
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

const initialNodes = [
  { id: "A", position: { x: 80, y: 170 }, data: { label: "A" } },
  { id: "B", position: { x: 270, y: 50 }, data: { label: "B" } },
  { id: "C", position: { x: 270, y: 300 }, data: { label: "C" } },
  { id: "D", position: { x: 470, y: 170 }, data: { label: "D" } },
  { id: "E", position: { x: 680, y: 50 }, data: { label: "E" } },
  { id: "F", position: { x: 680, y: 300 }, data: { label: "F" } },
  { id: "G", position: { x: 870, y: 170 }, data: { label: "G" } },
  { id: "H", position: { x: 1070, y: 170 }, data: { label: "H" } },
];

const initialEdges = [
  ["A", "B", 2],
  ["A", "C", 4],
  ["B", "D", 3],
  ["B", "E", 7],
  ["C", "D", 1],
  ["C", "F", 5],
  ["D", "E", 2],
  ["D", "G", 6],
  ["D", "F", 4],
  ["E", "H", 3],
  ["F", "G", 2],
  ["G", "H", 1],
].map(([source, target, weight], index) => ({
  id: `edge-${index}`,
  source,
  target,
  type: "smoothstep",
  label: String(weight),
  data: { weight },
}));

function findShortestPath(nodes, edges, start, goal) {
  if (!nodes.some((node) => node.id === start) ||
      !nodes.some((node) => node.id === goal)) {
    return null;
  }

  const distances = { [start]: 0 };
  const parents = {};
  const visited = new Set();
  const queue = [{ node: start, cost: 0 }];

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);

    const current = queue.shift();

    if (visited.has(current.node)) continue;
    visited.add(current.node);

    if (current.node === goal) {
      const path = [];
      let node = goal;

      while (node !== undefined) {
        path.unshift(node);
        node = parents[node];
      }

      return {
        path,
        cost: distances[goal],
        visited: [...visited],
      };
    }

    for (const edge of edges) {
      let neighbor = null;

      if (edge.source === current.node) {
        neighbor = edge.target;
      } else if (edge.target === current.node) {
        neighbor = edge.source;
      }

      if (!neighbor || visited.has(neighbor)) continue;

      const weight = Number(edge.data?.weight ?? edge.label);
      if (!Number.isFinite(weight) || weight < 0) continue;

      const newCost = current.cost + weight;

      if (
        distances[neighbor] === undefined ||
        newCost < distances[neighbor]
      ) {
        distances[neighbor] = newCost;
        parents[neighbor] = current.node;

        queue.push({
          node: neighbor,
          cost: newCost,
        });
      }
    }
  }

  return null;
}

function GraphLab() {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  const [start, setStart] = useState("A");
  const [goal, setGoal] = useState("D");

  const [selectedNode, setSelectedNode] = useState(null);
  const [selectedEdge, setSelectedEdge] = useState(null);

  const [nextNodeNumber, setNextNodeNumber] = useState(1);
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState(
    "Move nodes, create connections, change weights and experiment with your own graph."
  );

  useEffect(() => {
    if (!nodes.some((node) => node.id === start) && nodes.length) {
      setStart(nodes[0].id);
    }

    if (!nodes.some((node) => node.id === goal) && nodes.length) {
      setGoal(nodes[0].id);
    }
  }, [nodes, start, goal]);

  const clearResult = () => {
    setResult(null);
  };

  const onConnect = useCallback(
    (params) => {
      const duplicate = edges.some(
        (edge) =>
          (edge.source === params.source && edge.target === params.target) ||
          (edge.source === params.target && edge.target === params.source)
      );

      if (duplicate) {
        setMessage("These two nodes are already connected.");
        return;
      }

      setEdges((currentEdges) =>
        addEdge(
          {
            ...params,
            id: `edge-${Date.now()}`,
            type: "smoothstep",
            label: "1",
            data: { weight: 1 },
          },
          currentEdges
        )
      );

      clearResult();
      setMessage("New connection created with default weight 1. Click the edge to change its weight.");
    },
    [edges, setEdges]
  );

  const addNode = () => {
    const id = `N${nextNodeNumber}`;

    const newNode = {
      id,
      position: {
        x: 150 + ((nextNodeNumber - 1) % 4) * 130,
        y: 100 + Math.floor((nextNodeNumber - 1) / 4) * 120,
      },
      data: { label: id },
    };

    setNodes((currentNodes) => [...currentNodes, newNode]);
    setNextNodeNumber((number) => number + 1);
    clearResult();
    setMessage(`Node ${id} added. Drag it to your preferred position.`);
  };

  const editEdge = (event, edge) => {
    event.stopPropagation();

    const currentWeight = edge.data?.weight ?? edge.label ?? 1;
    const newWeight = window.prompt(
      `Enter a new positive weight for ${edge.source} — ${edge.target}:`,
      String(currentWeight)
    );

    if (newWeight === null) return;

    const weight = Number(newWeight);

    if (!Number.isFinite(weight) || weight <= 0) {
      window.alert("Please enter a positive number greater than zero.");
      return;
    }

    setEdges((currentEdges) =>
      currentEdges.map((item) =>
        item.id === edge.id
          ? {
              ...item,
              label: String(weight),
              data: { ...item.data, weight },
            }
          : item
      )
    );

    clearResult();
    setMessage(`Connection ${edge.source} — ${edge.target} now has weight ${weight}.`);
  };

  const deleteSelected = () => {
    if (selectedNode) {
      const id = selectedNode.id;

      if (id === start || id === goal) {
        window.alert("Choose a different start or goal before deleting this node.");
        return;
      }

      setNodes((currentNodes) =>
        currentNodes.filter((node) => node.id !== id)
      );

      setEdges((currentEdges) =>
        currentEdges.filter(
          (edge) => edge.source !== id && edge.target !== id
        )
      );

      setSelectedNode(null);
      clearResult();
      setMessage(`Node ${id} and its connections have been removed.`);
      return;
    }

    if (selectedEdge) {
      setEdges((currentEdges) =>
        currentEdges.filter((edge) => edge.id !== selectedEdge.id)
      );

      setSelectedEdge(null);
      clearResult();
      setMessage("Selected connection removed.");
      return;
    }

    setMessage("Select a node or connection first.");
  };

  const runSearch = () => {
    if (start === goal) {
      window.alert("Choose different start and goal nodes.");
      return;
    }

    const answer = findShortestPath(nodes, edges, start, goal);

    setResult(answer);

    if (answer) {
      setMessage(
        `UCS found the minimum-cost path from ${start} to ${goal}.`
      );
    } else {
      setMessage(
        `No path exists from ${start} to ${goal}. Try adding connections.`
      );
    }
  };

  const resetGraph = () => {
    setNodes(initialNodes);
    setEdges(initialEdges);
    setStart("A");
    setGoal("D");
    setNextNodeNumber(1);
    setResult(null);
    setSelectedNode(null);
    setSelectedEdge(null);
    setMessage("Original graph restored. Start experimenting again!");
  };

  const onSelectionChange = ({ nodes: selectedNodes, edges: selectedEdges }) => {
    setSelectedNode(selectedNodes[0] || null);
    setSelectedEdge(selectedEdges[0] || null);
  };

  const highlightedNodes = new Set(result?.path || []);

  const displayNodes = nodes.map((node) => ({
    ...node,
    className: highlightedNodes.has(node.id) ? "path-node" : "",
  }));

  const displayEdges = edges.map((edge) => {
    const path = result?.path || [];

    const isPathEdge =
      path.some(
        (node, index) =>
          index < path.length - 1 &&
          ((node === edge.source && path[index + 1] === edge.target) ||
            (node === edge.target && path[index + 1] === edge.source))
      );

    return {
      ...edge,
      className: isPathEdge ? "path-edge" : "",
      animated: isPathEdge,
    };
  });

  return (
    <div className="app">
      <header className="header">
        <div>
          <p className="eyebrow">SEARCHLAB / LEVEL 04</p>
          <h1>Play & Experiment</h1>
          <p className="subtitle">
            Build your own weighted graph and discover the shortest path.
          </p>
        </div>

        <span className="level-badge">Level 4 · Graph Laboratory</span>
      </header>

      <section className="toolbar">
        <div className="tool-group">
          <button className="primary-button" onClick={addNode}>
            + Add Node
          </button>

          <button className="secondary-button" onClick={deleteSelected}>
            Delete Selected
          </button>

          <button className="secondary-button" onClick={resetGraph}>
            Reset Graph
          </button>
        </div>

        <div className="selection-hint">
          Drag between node handles to connect nodes · Click an edge to edit its weight
        </div>
      </section>

      <main className="lab-layout">
        <section className="canvas-panel">
          <div className="canvas-heading">
            <div>
              <h2>Your Graph Workspace</h2>
              <p>Drag nodes and create your own connections.</p>
            </div>
            <span>{nodes.length} Nodes · {edges.length} Edges</span>
          </div>

          <div className="flow-wrapper">
            <ReactFlow
              nodes={displayNodes}
              edges={displayEdges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onEdgeClick={editEdge}
              onSelectionChange={onSelectionChange}
              fitView
              fitViewOptions={{ padding: 0.2 }}
              deleteKeyCode={["Backspace", "Delete"]}
              minZoom={0.2}
              maxZoom={2}
            >
              <Background color="#dce4ef" gap={20} />
              <Controls />
              <MiniMap
                nodeColor={(node) =>
                  highlightedNodes.has(node.id) ? "#32a879" : "#91a9ce"
                }
              />
            </ReactFlow>
          </div>
        </section>

        <aside className="settings-panel">
          <section className="settings-card">
            <h2>UCS Configuration</h2>
            <p>Select where the search begins and ends.</p>

            <label>
              Start Node
              <select value={start} onChange={(e) => {
                setStart(e.target.value);
                clearResult();
              }}>
                {nodes.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.id}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Goal Node
              <select value={goal} onChange={(e) => {
                setGoal(e.target.value);
                clearResult();
              }}>
                {nodes.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.id}
                  </option>
                ))}
              </select>
            </label>

            <button
              className="run-button"
              onClick={runSearch}
              disabled={nodes.length < 2}
            >
              Run Uniform Cost Search →
            </button>
          </section>

          <section className="settings-card">
            <h2>Graph Information</h2>

            <div className="stat-row">
              <span>Total Nodes</span>
              <strong>{nodes.length}</strong>
            </div>

            <div className="stat-row">
              <span>Total Connections</span>
              <strong>{edges.length}</strong>
            </div>

            <div className="stat-row">
              <span>Selected Node</span>
              <strong>{selectedNode?.id || "None"}</strong>
            </div>

            <div className="stat-row">
              <span>Selected Edge</span>
              <strong>
                {selectedEdge
                  ? `${selectedEdge.source} — ${selectedEdge.target}`
                  : "None"}
              </strong>
            </div>
          </section>

          <section className="settings-card">
            <h2>How to Experiment</h2>
            <ol className="instructions">
              <li>Add nodes using the Add Node button.</li>
              <li>Drag nodes to arrange your graph.</li>
              <li>Connect two nodes using their circular handles.</li>
              <li>Click a connection to change its weight.</li>
              <li>Select start and goal nodes.</li>
              <li>Run UCS to discover the minimum-cost path.</li>
            </ol>
          </section>
        </aside>
      </main>

      <section className="feedback-panel">
        <div className="message-card">
          <h2>Experiment Feedback</h2>
          <p>{message}</p>
        </div>

        {result && (
          <div className="result-card">
            {result.path ? (
              <>
                <span className="result-label">OPTIMAL PATH FOUND</span>
                <h2>{result.path.join(" → ")}</h2>
                <p>
                  Minimum Total Cost: <strong>{result.cost}</strong>
                </p>
                <p>
                  Nodes expanded: {result.visited.join(" → ")}
                </p>
              </>
            ) : (
              <>
                <span className="result-label">NO PATH FOUND</span>
                <h2>Try changing your graph</h2>
                <p>There is no connected route between the selected nodes.</p>
              </>
            )}
          </div>
        )}
      </section>

      <footer>
        SEARCHLAB · Build it. Change it. Explore it. Understand it.
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ReactFlowProvider>
      <GraphLab />
    </ReactFlowProvider>
  );
}
