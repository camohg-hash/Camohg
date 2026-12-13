import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as d3 from 'd3';
import { 
  ZoomIn, 
  ZoomOut, 
  RotateCcw, 
  Sliders,
  Activity,
  ArrowUpRight,
  ShieldAlert,
  AlertTriangle,
  Globe,
  Smartphone,
  ShoppingBag,
  User,
  DollarSign,
  Layers,
  Cpu,
  X,
  Copy,
  Check,
  Zap,
  Clock,
  CheckCircle2,
  FileText,
  Camera,
  Image as ImageIcon,
  Save,
  Download,
  Briefcase
} from 'lucide-react';
import { FraudPattern, Transaction, Case } from '../../types';

export interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  label: string;
  type: 'TTP' | 'CASE' | 'TRANSACTION' | 'IP' | 'MERCHANT' | 'DEVICE' | 'USER';
  subText?: string;
  riskScore?: number;
  severity?: 'Critical' | 'High' | 'Medium' | 'Low';
  amount?: number;
  patternId?: string;
  rawObj?: Record<string, unknown>;
}

export interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  source: string | GraphNode;
  target: string | GraphNode;
  label?: string;
  type?: string;
}

interface FraudGraphD3Props {
  patterns: FraudPattern[];
  transactions?: Transaction[];
  cases?: Case[];
  onSelectNode?: (node: GraphNode) => void;
  onSelectPattern?: (patternId: string) => void;
  onDeployRule?: (ruleCode: string, ruleName: string) => void;
  onAddCaseNote?: (caseId: string, noteText: string, imageDataUrl?: string) => Promise<void> | void;
}

export interface RiskFactor {
  id: string;
  title: string;
  description: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  category: 'Velocity' | 'Identity' | 'Infrastructure' | 'Behavioral' | 'Financial';
}

const TYPE_COLORS: Record<GraphNode['type'], { bg: string; border: string; glow: string; text: string }> = {
  TTP: { bg: '#10b981', border: '#34d399', glow: 'rgba(52, 211, 153, 0.4)', text: '#052e16' },
  CASE: { bg: '#f43f5e', border: '#fb7185', glow: 'rgba(251, 113, 133, 0.4)', text: '#881337' },
  TRANSACTION: { bg: '#f59e0b', border: '#fbbf24', glow: 'rgba(251, 191, 36, 0.4)', text: '#78350f' },
  IP: { bg: '#3b82f6', border: '#60a5fa', glow: 'rgba(96, 165, 250, 0.4)', text: '#1e3a8a' },
  MERCHANT: { bg: '#a855f7', border: '#c084fc', glow: 'rgba(192, 132, 252, 0.4)', text: '#581c87' },
  DEVICE: { bg: '#14b8a6', border: '#2dd4bf', glow: 'rgba(45, 212, 191, 0.4)', text: '#134e4a' },
  USER: { bg: '#ec4899', border: '#f472b6', glow: 'rgba(244, 114, 182, 0.4)', text: '#831843' }
};

function getNodeRiskFactors(node: GraphNode): RiskFactor[] {
  const factors: RiskFactor[] = [];
  const score = node.riskScore || 50;

  if (node.type === 'TTP') {
    factors.push({
      id: 'rf-ttp-1',
      title: 'Automated Attack Velocity Spike',
      description: 'Execution frequency exceeds 45 authorizations/minute across multi-region edge gateways.',
      severity: score >= 85 ? 'Critical' : 'High',
      category: 'Velocity'
    });
    factors.push({
      id: 'rf-ttp-2',
      title: 'Cross-Entity Infrastructure Linkage',
      description: 'Shared IP subnets and device fingerprints linked to 3+ active fraud investigation cases.',
      severity: 'High',
      category: 'Infrastructure'
    });
    factors.push({
      id: 'rf-ttp-3',
      title: 'Sequence Escalation Anomaly',
      description: 'Initial credential validation sequence immediately followed by rapid high-value withdrawal attempts.',
      severity: score >= 80 ? 'Critical' : 'Medium',
      category: 'Behavioral'
    });
  } else if (node.type === 'TRANSACTION') {
    if ((node.amount || 0) > 1500 || score >= 75) {
      factors.push({
        id: 'rf-tx-1',
        title: 'High Amount Baseline Deviation',
        description: `Transaction value ($${node.amount ? node.amount.toLocaleString('en-US', { minimumFractionDigits: 2 }) : '2,850.00'}) exceeds standard user baseline by >350%.`,
        severity: 'Critical',
        category: 'Financial'
      });
    }
    factors.push({
      id: 'rf-tx-2',
      title: 'Impossible Travel Geolocation Shift',
      description: 'Origin IP geolocation shifted across distinct global zones within a 15-minute window.',
      severity: score >= 75 ? 'Critical' : 'High',
      category: 'Velocity'
    });
    factors.push({
      id: 'rf-tx-3',
      title: 'AI Anomaly Model Risk Threshold',
      description: `Evaluated neural network fraud risk score rated at ${score}/100.`,
      severity: score >= 80 ? 'Critical' : 'Medium',
      category: 'Behavioral'
    });
  } else if (node.type === 'IP') {
    factors.push({
      id: 'rf-ip-1',
      title: 'Threat Intel Relay Blacklist',
      description: 'IP address flagged on global intelligence feeds as a commercial VPN exit node or Tor relay.',
      severity: 'Critical',
      category: 'Infrastructure'
    });
    factors.push({
      id: 'rf-ip-2',
      title: 'Multi-Account Session Convergence',
      description: 'IP used to authorize transactions across 6 distinct compromised user accounts within 24 hours.',
      severity: 'High',
      category: 'Identity'
    });
  } else if (node.type === 'CASE') {
    factors.push({
      id: 'rf-case-1',
      title: 'Multi-TTP Cluster Convergence Zone',
      description: 'Case record incorporates multiple correlated TTP threat vectors requiring regulatory SAR filing.',
      severity: node.severity === 'Critical' ? 'Critical' : 'High',
      category: 'Financial'
    });
    factors.push({
      id: 'rf-case-2',
      title: 'Mandatory Compliance Review Trigger',
      description: 'Aggregated exposure exceeds $50,000 threshold requiring senior compliance sign-off.',
      severity: 'High',
      category: 'Financial'
    });
  } else if (node.type === 'DEVICE') {
    factors.push({
      id: 'rf-dev-1',
      title: 'Headless Automation Signature',
      description: 'Puppeteer/Playwright automation framework signatures detected in navigator properties.',
      severity: 'Critical',
      category: 'Behavioral'
    });
    factors.push({
      id: 'rf-dev-2',
      title: 'Fingerprint Mismatch Anomaly',
      description: 'User-Agent claims Windows desktop OS but WebGL canvas rendering matches mobile GPU hardware.',
      severity: 'High',
      category: 'Identity'
    });
  } else if (node.type === 'MERCHANT') {
    factors.push({
      id: 'rf-mer-1',
      title: 'POS Authorization Velocity Spike',
      description: 'Merchant terminal experienced a 320% surge in rapid authorization requests within 1 hour.',
      severity: 'High',
      category: 'Velocity'
    });
    factors.push({
      id: 'rf-mer-2',
      title: 'Elevated Chargeback Ratio',
      description: 'Recent chargeback volume exceeds 3.2% of total settlement volume.',
      severity: 'Medium',
      category: 'Financial'
    });
  } else if (node.type === 'USER') {
    factors.push({
      id: 'rf-usr-1',
      title: 'Account Takeover (ATO) Pattern',
      description: 'Password reset and credential update performed immediately prior to high-value transaction.',
      severity: 'Critical',
      category: 'Identity'
    });
    factors.push({
      id: 'rf-usr-2',
      title: 'Unrecognized Device Login',
      description: 'Authentication attempt from unknown device fingerprint without multi-factor verification.',
      severity: 'High',
      category: 'Behavioral'
    });
  }

  return factors;
}

export const FraudGraphD3: React.FC<FraudGraphD3Props> = ({
  patterns,
  transactions = [],
  cases = [],
  onSelectNode,
  onSelectPattern,
  onDeployRule,
  onAddCaseNote
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Filters State
  const [enabledTypes, setEnabledTypes] = useState<Record<GraphNode['type'], boolean>>({
    TTP: true,
    CASE: true,
    TRANSACTION: true,
    IP: true,
    MERCHANT: true,
    DEVICE: true,
    USER: true
  });
  const [minRiskScore, setMinRiskScore] = useState<number>(0);
  const [chargeStrength, setChargeStrength] = useState<number>(-220);
  const [linkDistance, setLinkDistance] = useState<number>(90);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [hoveredNode, setHoveredNode] = useState<GraphNode | null>(null);
  const [copiedId, setCopiedId] = useState<boolean>(false);
  const [ruleDeployed, setRuleDeployed] = useState<boolean>(false);

  // Snapshot & Evidence Modal States
  const [isSnapshotModalOpen, setIsSnapshotModalOpen] = useState<boolean>(false);
  const [snapshotDataUrl, setSnapshotDataUrl] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [targetCaseId, setTargetCaseId] = useState<string>('');
  const [snapshotNoteText, setSnapshotNoteText] = useState<string>('');
  const [isSavingSnapshot, setIsSavingSnapshot] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Construct raw graph data
  const { rawNodes, rawLinks } = useMemo(() => {
    const nodeMap = new Map<string, GraphNode>();
    const linkArray: GraphLink[] = [];

    patterns.forEach(p => {
      // TTP Node
      const ttpId = `TTP_${p.id}`;
      if (!nodeMap.has(ttpId)) {
        nodeMap.set(ttpId, {
          id: ttpId,
          label: p.ttpCode,
          subText: p.name,
          type: 'TTP',
          riskScore: p.confidenceScore,
          severity: p.severity,
          patternId: p.id,
          rawObj: p as unknown as Record<string, unknown>
        });
      }

      // Case Nodes & Links
      p.affectedCaseIds.forEach(caseId => {
        const cId = `CASE_${caseId}`;
        if (!nodeMap.has(cId)) {
          nodeMap.set(cId, {
            id: cId,
            label: caseId,
            subText: `Case File (${p.severity})`,
            type: 'CASE',
            riskScore: p.confidenceScore,
            severity: p.severity
          });
        }
        linkArray.push({ source: ttpId, target: cId, label: 'Linked Case', type: 'CASE' });
      });

      // Transaction Nodes & Links
      p.affectedTransactionIds.forEach(txId => {
        const tId = `TX_${txId}`;
        if (!nodeMap.has(tId)) {
          nodeMap.set(tId, {
            id: tId,
            label: txId,
            subText: 'Flagged Sequence Tx',
            type: 'TRANSACTION',
            riskScore: 85
          });
        }
        linkArray.push({ source: ttpId, target: tId, label: 'Pattern Tx', type: 'TRANSACTION' });
      });

      // IP Nodes
      p.indicators.ips.forEach(ip => {
        const ipId = `IP_${ip}`;
        if (!nodeMap.has(ipId)) {
          nodeMap.set(ipId, {
            id: ipId,
            label: ip,
            subText: 'Infrastructure IP',
            type: 'IP',
            riskScore: 75
          });
        }
        linkArray.push({ source: ttpId, target: ipId, label: 'Shared IP', type: 'IP' });
      });

      // Merchant Nodes
      p.indicators.merchants.forEach(m => {
        const mId = `MERCHANT_${m}`;
        if (!nodeMap.has(mId)) {
          nodeMap.set(mId, {
            id: mId,
            label: m,
            subText: 'Target Merchant/POS',
            type: 'MERCHANT',
            riskScore: 65
          });
        }
        linkArray.push({ source: ttpId, target: mId, label: 'Target Merchant', type: 'MERCHANT' });
      });

      // Device Nodes
      p.indicators.devices.forEach(d => {
        const devId = `DEVICE_${d}`;
        if (!nodeMap.has(devId)) {
          nodeMap.set(devId, {
            id: devId,
            label: d,
            subText: 'Hardware Fingerprint',
            type: 'DEVICE',
            riskScore: 70
          });
        }
        linkArray.push({ source: ttpId, target: devId, label: 'Device Sig', type: 'DEVICE' });
      });

      // User Nodes
      (p.indicators.users || []).forEach(u => {
        const uId = `USER_${u}`;
        if (!nodeMap.has(uId)) {
          nodeMap.set(uId, {
            id: uId,
            label: u,
            subText: 'Compromised Target',
            type: 'USER',
            riskScore: 80
          });
        }
        linkArray.push({ source: ttpId, target: uId, label: 'Target Account', type: 'USER' });
      });
    });

    // Add extra connections from live transactions if available
    transactions.slice(0, 15).forEach(tx => {
      if (tx.score >= 40) {
        const tId = `TX_${tx.id}`;
        if (!nodeMap.has(tId)) {
          nodeMap.set(tId, {
            id: tId,
            label: tx.id,
            subText: `$${tx.amount.toFixed(0)} • ${tx.merchant}`,
            type: 'TRANSACTION',
            riskScore: tx.score,
            amount: tx.amount,
            rawObj: tx as unknown as Record<string, unknown>
          });
        }

        const ipId = `IP_${tx.location?.city || '198.51.100.42'}`;
        if (nodeMap.has(ipId)) {
          linkArray.push({ source: tId, target: ipId, label: 'Geo Hop', type: 'IP' });
        }

        const mId = `MERCHANT_${tx.merchant}`;
        if (nodeMap.has(mId)) {
          linkArray.push({ source: tId, target: mId, label: 'POS Auth', type: 'MERCHANT' });
        }
      }
    });

    return {
      rawNodes: Array.from(nodeMap.values()),
      rawLinks: linkArray
    };
  }, [patterns, transactions]);

  // Filter nodes & links based on user controls
  const { nodes, links } = useMemo(() => {
    const filteredNodes = rawNodes.filter(n => {
      const typeEnabled = enabledTypes[n.type];
      const riskOk = (n.riskScore ?? 0) >= minRiskScore;
      return typeEnabled && riskOk;
    });

    const validNodeIds = new Set(filteredNodes.map(n => n.id));

    const filteredLinks = rawLinks.filter(l => {
      const srcId = typeof l.source === 'object' ? (l.source as GraphNode).id : l.source;
      const tgtId = typeof l.target === 'object' ? (l.target as GraphNode).id : l.target;
      return validNodeIds.has(srcId) && validNodeIds.has(tgtId);
    });

    const clonedNodes: GraphNode[] = filteredNodes.map(n => ({ ...n }));
    const clonedLinks: GraphLink[] = filteredLinks.map(l => ({ ...l }));

    return { nodes: clonedNodes, links: clonedLinks };
  }, [rawNodes, rawLinks, enabledTypes, minRiskScore]);

  // Compute degree (connected links count) for each node
  const nodeDegrees = useMemo(() => {
    const counts = new Map<string, number>();
    links.forEach(l => {
      const sId = typeof l.source === 'object' ? (l.source as GraphNode).id : (l.source as string);
      const tId = typeof l.target === 'object' ? (l.target as GraphNode).id : (l.target as string);
      counts.set(sId, (counts.get(sId) || 0) + 1);
      counts.set(tId, (counts.get(tId) || 0) + 1);
    });
    return counts;
  }, [links]);

  // Render D3 Simulation
  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;

    const width = containerRef.current.clientWidth || 700;
    const height = 580;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    svg.attr('viewBox', `0 0 ${width} ${height}`);

    const g = svg.append('g').attr('class', 'main-graph-group');

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.2, 4])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom);

    const defs = svg.append('defs');
    
    const filter = defs.append('filter')
      .attr('id', 'node-glow')
      .attr('x', '-50%')
      .attr('y', '-50%')
      .attr('width', '200%')
      .attr('height', '200%');

    filter.append('feGaussianBlur')
      .attr('stdDeviation', '4')
      .attr('result', 'coloredBlur');

    const feMerge = filter.append('feMerge');
    feMerge.append('feMergeNode').attr('in', 'coloredBlur');
    feMerge.append('feMergeNode').attr('in', 'SourceGraphic');

    const simulation = d3.forceSimulation<GraphNode>(nodes)
      .force('link', d3.forceLink<GraphNode, GraphLink>(links)
        .id(d => d.id)
        .distance(linkDistance)
      )
      .force('charge', d3.forceManyBody().strength(chargeStrength))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(28));

    const linkGroup = g.append('g').attr('class', 'links');
    const linkLines = linkGroup.selectAll('line')
      .data<GraphLink>(links)
      .enter()
      .append('line')
      .attr('stroke', '#334155')
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', (d: GraphLink) => d.type === 'CASE' ? '4 2' : 'none');

    const nodeGroup = g.append('g').attr('class', 'nodes');

    const nodeNodes = nodeGroup.selectAll('g.node-item')
      .data<GraphNode>(nodes)
      .enter()
      .append('g')
      .attr('class', 'node-item')
      .style('cursor', 'pointer')
      .call(
        d3.drag<SVGGElement, GraphNode>()
          .on('start', (event, d: GraphNode) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (event, d: GraphNode) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on('end', (event, d: GraphNode) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      );

    nodeNodes.append('circle')
      .attr('r', (d: GraphNode) => d.type === 'TTP' ? 20 : d.type === 'CASE' ? 16 : 13)
      .attr('fill', (d: GraphNode) => TYPE_COLORS[d.type].bg)
      .attr('stroke', (d: GraphNode) => TYPE_COLORS[d.type].border)
      .attr('stroke-width', (d: GraphNode) => d.type === 'TTP' ? 3 : 2)
      .attr('filter', 'url(#node-glow)');

    nodeNodes.append('text')
      .text((d: GraphNode) => d.label)
      .attr('y', (d: GraphNode) => d.type === 'TTP' ? 32 : 26)
      .attr('text-anchor', 'middle')
      .attr('fill', '#e2e8f0')
      .attr('font-size', '10px')
      .attr('font-family', 'monospace')
      .attr('font-weight', 'bold')
      .attr('pointer-events', 'none');

    nodeNodes.append('text')
      .text((d: GraphNode) => d.type === 'TTP' ? 'TTP' : d.type === 'CASE' ? 'CASE' : d.type === 'TRANSACTION' ? 'TX' : d.type.slice(0, 3))
      .attr('dy', '.3em')
      .attr('text-anchor', 'middle')
      .attr('fill', (d: GraphNode) => TYPE_COLORS[d.type].text)
      .attr('font-size', '9px')
      .attr('font-family', 'sans-serif')
      .attr('font-weight', '900')
      .attr('pointer-events', 'none');

    nodeNodes
      .on('mouseover', (event, d: GraphNode) => {
        setHoveredNode(d);
        const connectedNodeIds = new Set<string>([d.id]);
        linkLines.style('stroke', (l: GraphLink) => {
          const sId = typeof l.source === 'object' ? (l.source as GraphNode).id : l.source;
          const tId = typeof l.target === 'object' ? (l.target as GraphNode).id : l.target;
          if (sId === d.id || tId === d.id) {
            connectedNodeIds.add(sId as string);
            connectedNodeIds.add(tId as string);
            return TYPE_COLORS[d.type].border;
          }
          return '#1e293b';
        }).style('stroke-opacity', (l: GraphLink) => {
          const sId = typeof l.source === 'object' ? (l.source as GraphNode).id : l.source;
          const tId = typeof l.target === 'object' ? (l.target as GraphNode).id : l.target;
          return (sId === d.id || tId === d.id) ? 1 : 0.15;
        });

        nodeNodes.style('opacity', (n: GraphNode) => connectedNodeIds.has(n.id) ? 1 : 0.25);
      })
      .on('mouseout', () => {
        setHoveredNode(null);
        linkLines.style('stroke', '#334155').style('stroke-opacity', 0.6);
        nodeNodes.style('opacity', 1);
      })
      .on('click', (event, d: GraphNode) => {
        setSelectedNode(d);
        setRuleDeployed(false);
        if (onSelectNode) onSelectNode(d);
        if (d.patternId && onSelectPattern) onSelectPattern(d.patternId);
      });

    simulation.on('tick', () => {
      linkLines
        .attr('x1', (d: GraphLink) => (d.source as GraphNode).x || 0)
        .attr('y1', (d: GraphLink) => (d.source as GraphNode).y || 0)
        .attr('x2', (d: GraphLink) => (d.target as GraphNode).x || 0)
        .attr('y2', (d: GraphLink) => (d.target as GraphNode).y || 0);

      nodeNodes
        .attr('transform', (d: GraphNode) => `translate(${d.x || 0},${d.y || 0})`);
    });

    (svgRef.current as SVGSVGElement & { zoomControls?: { zoomIn: () => void; zoomOut: () => void; reset: () => void } }).zoomControls = {
      zoomIn: () => svg.transition().duration(300).call(zoom.scaleBy, 1.3),
      zoomOut: () => svg.transition().duration(300).call(zoom.scaleBy, 0.7),
      reset: () => svg.transition().duration(400).call(zoom.transform, d3.zoomIdentity)
    };

    return () => {
      simulation.stop();
    };
  }, [nodes, links, chargeStrength, linkDistance]);

  const handleZoomIn = () => {
    const controls = (svgRef.current as SVGSVGElement & { zoomControls?: { zoomIn: () => void } })?.zoomControls;
    if (controls) controls.zoomIn();
  };

  const handleZoomOut = () => {
    const controls = (svgRef.current as SVGSVGElement & { zoomControls?: { zoomOut: () => void } })?.zoomControls;
    if (controls) controls.zoomOut();
  };

  const handleResetZoom = () => {
    const controls = (svgRef.current as SVGSVGElement & { zoomControls?: { reset: () => void } })?.zoomControls;
    if (controls) controls.reset();
  };

  const handleOpenSnapshotModal = async () => {
    if (!svgRef.current) return;
    setIsCapturing(true);
    
    try {
      const width = svgRef.current.clientWidth || 800;
      const height = svgRef.current.clientHeight || 580;

      const clonedSvg = svgRef.current.cloneNode(true) as SVGSVGElement;
      clonedSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clonedSvg.setAttribute('width', `${width}`);
      clonedSvg.setAttribute('height', `${height}`);

      // Add a clean dark canvas background
      const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      bgRect.setAttribute('width', '100%');
      bgRect.setAttribute('height', '100%');
      bgRect.setAttribute('fill', '#020617');
      clonedSvg.insertBefore(bgRect, clonedSvg.firstChild);

      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(clonedSvg);
      const svgDataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgString);

      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = width * 2;
        canvas.height = height * 2;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.scale(2, 2);
          ctx.fillStyle = '#020617';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          // Add evidence watermark timestamp & header
          ctx.fillStyle = 'rgba(52, 211, 153, 0.8)';
          ctx.font = 'bold 11px monospace';
          ctx.fillText(`DEFINE.AI FORENSIC TOPOLOGY SNAPSHOT // ${new Date().toISOString()}`, 16, height - 16);

          const pngUrl = canvas.toDataURL('image/png');
          setSnapshotDataUrl(pngUrl);
        } else {
          setSnapshotDataUrl(svgDataUrl);
        }
        setIsCapturing(false);
      };
      img.onerror = () => {
        setSnapshotDataUrl(svgDataUrl);
        setIsCapturing(false);
      };
      img.src = svgDataUrl;

      // Determine default target case ID
      let defaultCaseId = cases[0]?.id || 'CASE-101';
      if (selectedNode) {
        if (selectedNode.type === 'CASE') {
          defaultCaseId = selectedNode.id.replace('CASE_', '');
        } else if (selectedNode.patternId) {
          const matchingPat = patterns.find(p => p.id === selectedNode.patternId);
          if (matchingPat && matchingPat.affectedCaseIds.length > 0) {
            defaultCaseId = matchingPat.affectedCaseIds[0];
          }
        }
      }
      setTargetCaseId(defaultCaseId);

      const defaultNote = selectedNode
        ? `Topology Evidence Snapshot captured for ${selectedNode.label} (${selectedNode.type}). Risk score: ${selectedNode.riskScore ?? 80}%.`
        : `Force-directed topology overview snapshot capturing ${nodes.length} nodes and ${links.length} correlation links.`;
      setSnapshotNoteText(defaultNote);

      setIsSnapshotModalOpen(true);
    } catch (err) {
      console.error('Snapshot capture error:', err);
      setIsCapturing(false);
    }
  };

  const handleSaveSnapshotToCase = async () => {
    if (!targetCaseId) return;
    setIsSavingSnapshot(true);
    try {
      if (onAddCaseNote && snapshotDataUrl) {
        await onAddCaseNote(targetCaseId, snapshotNoteText, snapshotDataUrl);
      }
      setToastMsg(`Evidence snapshot saved to Case #${targetCaseId}`);
      setTimeout(() => setToastMsg(null), 4000);
      setIsSnapshotModalOpen(false);
    } catch (err) {
      console.error('Error saving snapshot to case:', err);
    } finally {
      setIsSavingSnapshot(false);
    }
  };

  const handleDownloadSnapshot = () => {
    if (!snapshotDataUrl) return;
    const a = document.createElement('a');
    a.href = snapshotDataUrl;
    a.download = `topology_snapshot_${targetCaseId || 'evidence'}_${Date.now()}.png`;
    a.click();
  };

  const toggleType = (type: GraphNode['type']) => {
    setEnabledTypes(prev => ({ ...prev, [type]: !prev[type] }));
  };

  const handleCopyNodeId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const selectedNodeRiskFactors = useMemo(() => {
    if (!selectedNode) return [];
    return getNodeRiskFactors(selectedNode);
  }, [selectedNode]);

  const getNodeIcon = (type: GraphNode['type']) => {
    switch (type) {
      case 'TTP': return <Cpu className="w-4 h-4 text-emerald-400" />;
      case 'CASE': return <ShieldAlert className="w-4 h-4 text-rose-400" />;
      case 'TRANSACTION': return <DollarSign className="w-4 h-4 text-amber-400" />;
      case 'IP': return <Globe className="w-4 h-4 text-blue-400" />;
      case 'MERCHANT': return <ShoppingBag className="w-4 h-4 text-purple-400" />;
      case 'DEVICE': return <Smartphone className="w-4 h-4 text-teal-400" />;
      case 'USER': return <User className="w-4 h-4 text-pink-400" />;
    }
  };

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-6 flex flex-col">
      
      {/* Header & Legend Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-400 animate-pulse" />
            D3 Force-Directed TTP Correlation Topology
          </h2>
          <p className="text-xs text-slate-400">
            Interactive physics network graphing shared infrastructure, case overlaps, and transaction sequences
          </p>
        </div>

        {/* Legend Pills */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          {(Object.keys(TYPE_COLORS) as Array<GraphNode['type']>).map(type => (
            <button
              key={type}
              onClick={() => toggleType(type)}
              className={`px-2.5 py-1 rounded-lg border font-bold flex items-center gap-1.5 transition-all ${
                enabledTypes[type]
                  ? 'bg-black/50 text-white shadow'
                  : 'bg-black/20 text-slate-600 border-white/5 opacity-50'
              }`}
              style={{ borderColor: enabledTypes[type] ? TYPE_COLORS[type].border : 'rgba(255,255,255,0.05)' }}
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: TYPE_COLORS[type].bg }} />
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Physics Sliders & Canvas Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-black/40 p-3 rounded-xl border border-white/5 text-xs text-slate-300">
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-2">
            <Sliders className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-slate-400">Repulsion Force:</span>
            <input
              type="range"
              min="-600"
              max="-50"
              value={chargeStrength}
              onChange={e => setChargeStrength(Number(e.target.value))}
              className="w-24 accent-emerald-500 cursor-pointer"
            />
            <span className="font-mono text-emerald-400">{chargeStrength}</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-400">Link Length:</span>
            <input
              type="range"
              min="40"
              max="200"
              value={linkDistance}
              onChange={e => setLinkDistance(Number(e.target.value))}
              className="w-24 accent-emerald-500 cursor-pointer"
            />
            <span className="font-mono text-emerald-400">{linkDistance}px</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-400">Min Risk Threshold:</span>
            <input
              type="range"
              min="0"
              max="90"
              step="10"
              value={minRiskScore}
              onChange={e => setMinRiskScore(Number(e.target.value))}
              className="w-20 accent-emerald-500 cursor-pointer"
            />
            <span className="font-mono text-amber-400">{minRiskScore}%</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleOpenSnapshotModal}
            disabled={isCapturing}
            className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg text-emerald-400 font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm"
            title="Snapshot Graph Layout as Case Evidence"
          >
            <Camera className="w-4 h-4 text-emerald-400" />
            <span>{isCapturing ? 'Capturing...' : 'Snapshot Evidence'}</span>
          </button>

          <button
            onClick={handleZoomIn}
            className="p-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-300 transition-all"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={handleZoomOut}
            className="p-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-300 transition-all"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={handleResetZoom}
            className="p-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-300 transition-all"
            title="Reset View"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Responsive Grid: Graph Canvas on Left, Interactive Node Inspector Sidebar on Right */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        
        {/* D3 SVG Canvas Area (XL: 2 Columns) */}
        <div ref={containerRef} className="xl:col-span-2 relative w-full h-[580px] bg-[#020617] rounded-2xl border border-white/10 overflow-hidden shadow-inner flex flex-col">
          <svg
            ref={svgRef}
            className="w-full h-full cursor-grab active:cursor-grabbing"
          />

          {/* Quick Hover Tooltip Overlay on Canvas */}
          {hoveredNode && !selectedNode && (
            <div className="absolute bottom-4 left-4 bg-black/90 backdrop-blur-md border border-white/20 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 shadow-lg pointer-events-none flex items-center gap-3">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: TYPE_COLORS[hoveredNode.type].bg }} />
              <div>
                <div className="font-bold text-white">{hoveredNode.label}</div>
                <div className="text-[10px] text-slate-400">{hoveredNode.subText || hoveredNode.type}</div>
              </div>
            </div>
          )}
        </div>

        {/* Interactive Node Metadata & Risk Factors Inspector Sidebar (XL: 1 Column) */}
        <div className="xl:col-span-1 bg-[#020617] border border-white/10 rounded-2xl p-5 flex flex-col space-y-4 h-[580px] overflow-y-auto custom-scrollbar shadow-2xl">
          {selectedNode ? (
            <div className="space-y-5 animate-in fade-in duration-300">
              
              {/* Node Sidebar Header */}
              <div className="flex items-start justify-between border-b border-white/10 pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span 
                      className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold flex items-center gap-1"
                      style={{ 
                        backgroundColor: `${TYPE_COLORS[selectedNode.type].bg}20`,
                        color: TYPE_COLORS[selectedNode.type].border,
                        border: `1px solid ${TYPE_COLORS[selectedNode.type].border}40`
                      }}
                    >
                      {getNodeIcon(selectedNode.type)}
                      {selectedNode.type} NODE
                    </span>
                    {selectedNode.severity && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                        {selectedNode.severity}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    {selectedNode.label}
                    <button
                      onClick={() => handleCopyNodeId(selectedNode.id)}
                      className="text-slate-500 hover:text-slate-300 transition-colors p-1"
                      title="Copy Node ID"
                    >
                      {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </h3>
                  {selectedNode.subText && (
                    <p className="text-xs text-slate-400 font-mono">{selectedNode.subText}</p>
                  )}
                </div>

                <button
                  onClick={() => setSelectedNode(null)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
                  title="Close Sidebar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Risk Score & Meter Bar */}
              <div className="bg-black/50 border border-white/5 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 flex items-center gap-1.5 font-bold">
                    <ShieldAlert className="w-4 h-4 text-rose-400" />
                    Fraud Risk & Confidence Index
                  </span>
                  <span className="font-mono font-bold text-rose-400 text-sm">
                    {selectedNode.riskScore ?? 80}%
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div 
                    className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-amber-500 to-rose-500"
                    style={{ width: `${selectedNode.riskScore ?? 80}%` }}
                  />
                </div>
              </div>

              {/* Detailed Metadata Grid */}
              <div className="space-y-2">
                <h4 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-emerald-400" />
                  Entity Technical Metadata
                </h4>

                <div className="bg-black/40 border border-white/5 rounded-xl p-3 grid grid-cols-2 gap-3 text-xs font-mono">
                  <div>
                    <span className="text-[10px] text-slate-500 block">NODE IDENTIFIER</span>
                    <span className="text-slate-200 truncate block">{selectedNode.id}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">TOPOLOGY DEGREE</span>
                    <span className="text-emerald-400 font-bold block">
                      {nodeDegrees.get(selectedNode.id) || 1} Connected Links
                    </span>
                  </div>

                  {selectedNode.amount !== undefined && (
                    <div>
                      <span className="text-[10px] text-slate-500 block">AMOUNT EXPOSURE</span>
                      <span className="text-emerald-400 font-bold block">
                        ${selectedNode.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  )}

                  {selectedNode.patternId && (
                    <div>
                      <span className="text-[10px] text-slate-500 block">CORRELATED TTP</span>
                      <span className="text-blue-400 font-bold block">{selectedNode.patternId}</span>
                    </div>
                  )}

                  <div>
                    <span className="text-[10px] text-slate-500 block">ANOMALY STATUS</span>
                    <span className="text-rose-400 font-bold block">FLAGGED</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-500 block">DETECTION ENGINE</span>
                    <span className="text-slate-300 block">D3-TTP Graph v2.4</span>
                  </div>
                </div>
              </div>

              {/* Flagged Risk Factors Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    Flagged Risk Factors ({selectedNodeRiskFactors.length})
                  </h4>
                </div>

                <div className="space-y-2">
                  {selectedNodeRiskFactors.map((factor) => (
                    <div 
                      key={factor.id} 
                      className="bg-black/60 border border-white/10 rounded-xl p-3 space-y-1.5 hover:border-rose-500/30 transition-all"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            factor.severity === 'Critical' ? 'bg-rose-500' :
                            factor.severity === 'High' ? 'bg-amber-500' : 'bg-blue-500'
                          }`} />
                          {factor.title}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
                          factor.severity === 'Critical' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' :
                          factor.severity === 'High' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                          'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                        }`}>
                          {factor.severity}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {factor.description}
                      </p>
                      <div className="pt-1 flex items-center gap-2">
                        <span className="text-[9px] font-mono text-slate-500">CATEGORY:</span>
                        <span className="text-[9px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                          {factor.category}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Controls Footer */}
              <div className="pt-2 border-t border-white/10 space-y-2">
                {selectedNode.patternId && (
                  <button
                    onClick={() => {
                      if (onSelectPattern && selectedNode.patternId) {
                        onSelectPattern(selectedNode.patternId);
                      }
                    }}
                    className="w-full py-2 bg-emerald-500 text-black font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20"
                  >
                    Inspect Correlated TTP Pattern Matrix <ArrowUpRight className="w-4 h-4" />
                  </button>
                )}

                <button
                  onClick={handleOpenSnapshotModal}
                  className="w-full py-2 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all"
                >
                  <Camera className="w-4 h-4 text-blue-400" /> Save Graph Layout as Case Evidence
                </button>

                <button
                  onClick={() => {
                    setRuleDeployed(true);
                    if (onDeployRule) {
                      onDeployRule(`RULE_${selectedNode.id}`, `Automated Edge Defense for ${selectedNode.label}`);
                    }
                  }}
                  disabled={ruleDeployed}
                  className={`w-full py-2 border font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all ${
                    ruleDeployed
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
                  }`}
                >
                  {ruleDeployed ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Real-time Filter Rule Activated
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 text-amber-400" /> Deploy Mitigation Rule Policy
                    </>
                  )}
                </button>
              </div>

            </div>
          ) : (
            /* Empty State when no node selected */
            <div className="flex flex-col items-center justify-center h-full text-center p-4 space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                <Layers className="w-7 h-7 text-emerald-400 animate-pulse" />
              </div>

              <div className="space-y-2 max-w-xs">
                <h3 className="text-sm font-bold text-white">Entity & Topology Inspector</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Click on any node in the force-directed graph to inspect detailed technical metadata, risk scores, and flagged anomaly indicators.
                </p>
              </div>

              {/* Topology Quick Stats */}
              <div className="w-full bg-black/40 border border-white/5 rounded-xl p-3 text-xs font-mono space-y-2 text-left">
                <span className="text-[10px] text-slate-500 uppercase block font-bold">Network Summary</span>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Total Active Nodes:</span>
                  <span className="text-emerald-400 font-bold">{nodes.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Link Correlations:</span>
                  <span className="text-blue-400 font-bold">{links.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">High Risk Patterns:</span>
                  <span className="text-rose-400 font-bold">
                    {patterns.filter(p => p.severity === 'Critical' || p.severity === 'High').length}
                  </span>
                </div>
              </div>

              <button
                onClick={handleOpenSnapshotModal}
                disabled={isCapturing}
                className="w-full py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg"
              >
                <Camera className="w-4 h-4 text-emerald-400" />
                {isCapturing ? 'Rendering Canvas...' : 'Attach Topology Snapshot to Case'}
              </button>

              <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Live Physics Engine Active
              </div>
            </div>
          )}
        </div>

      </div>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-[120] bg-emerald-500 text-black px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom duration-300">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Evidence Snapshot Modal */}
      {isSnapshotModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
          <div className="w-full max-w-2xl bg-[#0b0f19] border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto custom-scrollbar">
            
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-white uppercase tracking-tight">Save Topology Snapshot to Case Evidence</h3>
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">
                    Capture force-directed network layout & attach to Case Management notes
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsSnapshotModalOpen(false)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/5 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Snapshot Image Preview */}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <ImageIcon className="w-3.5 h-3.5 text-emerald-400" /> Snapshot Visual Preview
              </label>
              <div className="relative w-full h-64 bg-[#020617] border border-white/10 rounded-2xl overflow-hidden flex items-center justify-center group shadow-inner">
                {snapshotDataUrl ? (
                  <img 
                    src={snapshotDataUrl} 
                    alt="Graph Layout Snapshot" 
                    className="w-full h-full object-contain p-2"
                  />
                ) : (
                  <div className="text-xs text-slate-500 animate-pulse flex items-center gap-2">
                    <Camera className="w-4 h-4 text-emerald-400 animate-spin" /> Rendering SVG Topology...
                  </div>
                )}
                {snapshotDataUrl && (
                  <button
                    onClick={handleDownloadSnapshot}
                    className="absolute top-3 right-3 px-3 py-1.5 bg-black/80 hover:bg-black border border-white/20 text-slate-200 rounded-xl text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 opacity-90 hover:opacity-100 transition-all shadow-lg"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" /> Export PNG
                  </button>
                )}
              </div>
            </div>

            {/* Form Inputs: Target Case & Notes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                  <Briefcase className="w-3.5 h-3.5 text-blue-400" /> Select Target Case File
                </label>
                <select
                  value={targetCaseId}
                  onChange={e => setTargetCaseId(e.target.value)}
                  className="w-full bg-black/50 border border-white/10 rounded-xl py-2.5 px-3 text-xs text-white outline-none focus:border-emerald-500/50 font-mono"
                >
                  {cases.length === 0 ? (
                    <option value="CASE-101">CASE-101 (Default System Case)</option>
                  ) : (
                    cases.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.id} // {c.status.toUpperCase()} // TX: {c.transactionId}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="space-y-2 md:col-span-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 text-purple-400" /> Forensic Evidence Description & Note
                </label>
                <textarea
                  rows={3}
                  value={snapshotNoteText}
                  onChange={e => setSnapshotNoteText(e.target.value)}
                  className="w-full bg-black/50 border border-white/10 rounded-xl p-3 text-xs text-white outline-none focus:border-emerald-500/50 leading-relaxed font-sans"
                  placeholder="Enter notes describing the captured layout, cluster anomaly, or linked indicators..."
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 border-t border-white/10 pt-4">
              <button
                onClick={() => setIsSnapshotModalOpen(false)}
                className="px-5 py-2.5 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveSnapshotToCase}
                disabled={isSavingSnapshot || !snapshotDataUrl}
                className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2 transition-all shadow-lg shadow-emerald-500/20"
              >
                {isSavingSnapshot ? (
                  <>
                    <Camera className="w-4 h-4 animate-spin" /> Saving Evidence...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" /> Save to Case Notes
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
