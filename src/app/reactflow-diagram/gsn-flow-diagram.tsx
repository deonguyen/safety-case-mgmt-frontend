"use client";

import { useCallback, useEffect } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  Panel,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Edge,
  Node,
  MarkerType,
} from "reactflow";
import "reactflow/dist/style.css";
import { GsnNode, PILLAR_COLUMNS } from "./types";
import { nodeTypes } from "./gsn-node";

export function layoutGsnNodes(nodes: GsnNode[]): {
  flowNodes: Node[];
  flowEdges: Edge[];
} {
  const pillarYOffsets: Record<string, number> = {
    P1: 300,
    P2: 300,
    P3: 300,
    P4: 300,
    P5: 300,
    P6: 300,
    P7: 300,
  };

  const flowNodes: Node[] = nodes.map((node) => {
    let x = 860;
    let y = 30;

    if (node.id === "G0") {
      x = 860;
      y = 30;
    } else if (node.id === "C0") {
      x = 590;
      y = 30;
    } else if (node.id === "S0") {
      x = 860;
      y = 160;
    } else if (node.pillarId in PILLAR_COLUMNS) {
      x = PILLAR_COLUMNS[node.pillarId];
      y = pillarYOffsets[node.pillarId] || 300;
      pillarYOffsets[node.pillarId] += 130;
    }

    return {
      id: node.id,
      type: "gsnNode",
      position: { x, y },
      data: {
        id: node.id,
        pillarId: node.pillarId,
        type: node.type,
        title: node.title,
        description: node.description,
      },
    };
  });

  const flowEdges: Edge[] = nodes
    .filter((n) => n.parentId)
    .map((n) => {
      const isContext = n.type === "context";
      return {
        id: `e-${n.parentId}-${n.id}`,
        source: n.parentId!,
        target: n.id,
        type: "smoothstep",
        style: {
          stroke: isContext ? "#94a3b8" : "#0284c7",
          strokeWidth: 2,
          strokeDasharray: isContext ? "5 5" : undefined,
        },
        markerEnd: isContext
          ? undefined
          : {
              type: MarkerType.ArrowClosed,
              color: "#0284c7",
              width: 16,
              height: 16,
            },
      };
    });

  return { flowNodes, flowEdges };
}

interface GsnFlowDiagramProps {
  gsnNodes: GsnNode[];
}

export function GsnFlowDiagram({ gsnNodes }: GsnFlowDiagramProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  useEffect(() => {
    const { flowNodes, flowEdges } = layoutGsnNodes(gsnNodes);
    setNodes(flowNodes);
    setEdges(flowEdges);
  }, [gsnNodes, setNodes, setEdges]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges],
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onConnect={onConnect}
      nodeTypes={nodeTypes}
      fitView
      attributionPosition="bottom-left"
      className="bg-muted/10"
    >
      <Background gap={20} size={1} />
      <Controls />
      <MiniMap
        nodeStrokeColor="#0284c7"
        nodeColor="#e0f2fe"
        maskColor="rgba(0, 0, 0, 0.05)"
        className="border rounded-md shadow-xs"
      />
      <Panel
        position="top-left"
        className="bg-background/90 backdrop-blur-xs p-2 rounded-md border text-xs text-muted-foreground flex items-center gap-4 shadow-xs"
      >
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 inline-block" /> Goal
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 skew-x-[-8deg] inline-block" /> Strategy
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Evidence
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-400 inline-block" /> Context
        </span>
      </Panel>
    </ReactFlow>
  );
}