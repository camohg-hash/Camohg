import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import * as d3 from 'd3';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-110m.json';
import { 
  Globe, 
  ShieldAlert, 
  Maximize2, 
  Minimize2, 
  RotateCcw, 
  Play, 
  Pause, 
  Radio, 
  X, 
  Search, 
  ArrowUpRight, 
  Lock, 
  MapPin, 
  Compass,
  Zap
} from 'lucide-react';
import { Transaction, TransactionStatus } from '../../types';

export interface GlobalThreatMapProps {
  transactions: Transaction[];
  onSelectTransaction?: (tx: Transaction) => void;
  onInterdictIp?: (ip: string) => void;
  selectedTxId?: string | null;
  className?: string;
}

// Global coordinates lookup dictionary for common cities, countries, and fallback region mapping
const CITY_COORDINATES: Record<string, [number, number]> = {
  // North America
  'new york': [-74.006, 40.7128],
  'new york, us': [-74.006, 40.7128],
  'ny, us': [-74.006, 40.7128],
  'los angeles': [-118.2437, 34.0522],
  'chicago': [-87.6298, 41.8781],
  'miami': [-80.1918, 25.7617],
  'san francisco': [-122.4194, 37.7749],
  'toronto': [-79.3832, 43.6532],
  'toronto, ca': [-79.3832, 43.6532],
  'vancouver': [-123.1207, 49.2827],
  'mexico city': [-99.1332, 19.4326],
  'mexico city, mx': [-99.1332, 19.4326],
  'us': [-95.7129, 37.0902],

  // Europe
  'london': [-0.1278, 51.5074],
  'london, uk': [-0.1278, 51.5074],
  'paris': [2.3522, 48.8566],
  'paris, fr': [2.3522, 48.8566],
  'berlin': [13.405, 52.52],
  'berlin, de': [13.405, 52.52],
  'frankfurt': [8.6821, 50.1109],
  'amsterdam': [4.9041, 52.3676],
  'zurich': [8.5417, 47.3769],
  'madrid': [-3.7038, 40.4168],
  'bucharest': [26.1025, 44.4268],
  'bucharest, ro': [26.1025, 44.4268],
  'kyiv': [30.5234, 50.4501],
  'kyiv, ua': [30.5234, 50.4501],
  'moscow': [37.6173, 55.7558],
  'moscow, ru': [37.6173, 55.7558],
  'warsaw': [21.0122, 52.2297],

  // Asia / Pacific
  'tokyo': [139.6917, 35.6895],
  'tokyo, jp': [139.6917, 35.6895],
  'beijing': [116.4074, 39.9042],
  'beijing, cn': [116.4074, 39.9042],
  'shenzhen': [114.0579, 22.5431],
  'hong kong': [114.1694, 22.3193],
  'singapore': [103.8198, 1.3521],
  'singapore, sg': [103.8198, 1.3521],
  'seoul': [126.978, 37.5665],
  'seoul, kr': [126.978, 37.5665],
  'mumbai': [72.8777, 19.076],
  'mumbai, in': [72.8777, 19.076],
  'sydney': [151.2093, -33.8688],
  'sydney, au': [151.2093, -33.8688],
  'manila': [120.9842, 14.5995],
  'jakarta': [106.8456, -6.2088],
  'bangkok': [100.5018, 13.7563],

  // Middle East & Africa
  'dubai': [55.2708, 25.2048],
  'dubai, ae': [55.2708, 25.2048],
  'tel aviv': [34.7818, 32.0853],
  'riyadh': [46.7166, 24.7136],
  'istanbul': [28.9784, 41.0082],
  'cairo': [31.2357, 30.0444],
  'lagos': [3.3792, 6.5244],
  'lagos, ng': [3.3792, 6.5244],
  'johannesburg': [28.0473, -26.2041],
  'johannesburg, za': [28.0473, -26.2041],
  'nairobi': [36.8219, -1.2921],

  // South America
  'são paulo': [-46.6333, -23.5505],
  'sao paulo, br': [-46.6333, -23.5505],
  'buenos aires': [-58.3816, -34.6037],
  'bogota': [-74.0721, 4.711],
  'lima': [-77.0428, -12.0464]
};

// Security Operations Center (SOC) central hub coordinates (e.g., New York SOC)
const SOC_HUB_COORDINATES: [number, number] = [-74.006, 40.7128];

// Hash function to consistently map unknown locations/IPs to valid lat/lng coordinates
const getCoordinatesForTx = (tx: Transaction): [number, number] => {
  const locLower = (tx.location || '').toLowerCase().trim();
  if (CITY_COORDINATES[locLower]) {
    return CITY_COORDINATES[locLower];
  }

  // Partial search in dictionary
  for (const [key, coords] of Object.entries(CITY_COORDINATES)) {
    if (locLower.includes(key) || key.includes(locLower)) {
      return coords;
    }
  }

  // Generate deterministic coordinates based on location or IP string hash
  let hash = 0;
  const str = (tx.location + tx.ipAddress + tx.merchant).toLowerCase();
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }

  const lng = (((hash % 3600) / 10) - 180);
  const lat = ((((hash >> 3) % 1400) / 10) - 70);
  return [lng, lat];
};

export const GlobalThreatMapD3: React.FC<GlobalThreatMapProps> = ({
  transactions,
  onSelectTransaction,
  onInterdictIp,
  selectedTxId,
  className = ''
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Projection modes: 'naturalEarth' | 'mercator' | 'orthographic'
  const [projectionType, setProjectionType] = useState<'naturalEarth' | 'mercator' | 'orthographic'>('naturalEarth');
  const [riskFilter, setRiskFilter] = useState<'ALL' | 'SUSPICIOUS' | 'CRITICAL' | 'BLOCKED'>('ALL');
  const [showArcs, setShowArcs] = useState<boolean>(true);
  const [showPulse, setShowPulse] = useState<boolean>(true);
  const [showGraticule, setShowGraticule] = useState<boolean>(true);
  const [isRotating, setIsRotating] = useState<boolean>(false);
  const [rotationAngle, setRotationAngle] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeHoverTx, setActiveHoverTx] = useState<Transaction | null>(null);
  const [activeModalTx, setActiveModalTx] = useState<Transaction | null>(null);

  // Parse World TopoJSON to GeoJSON
  const { landGeoJson, countriesGeoJson } = useMemo(() => {
    try {
      const land = feature(worldAtlas as any, worldAtlas.objects.land as any);
      const countries = feature(worldAtlas as any, worldAtlas.objects.countries as any);
      return { landGeoJson: land, countriesGeoJson: countries };
    } catch (e) {
      console.error('Failed to parse world-atlas topojson:', e);
      return { landGeoJson: null, countriesGeoJson: null };
    }
  }, []);

  // Filter transactions based on active risk filter and search query
  const filteredTransactions = useMemo(() => {
    return transactions.filter(tx => {
      // Risk filter
      if (riskFilter === 'SUSPICIOUS' && tx.score < 50) return false;
      if (riskFilter === 'CRITICAL' && tx.score < 80) return false;
      if (riskFilter === 'BLOCKED' && tx.status !== TransactionStatus.BLOCKED) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match = (tx.location || '').toLowerCase().includes(q) ||
          (tx.ipAddress || '').toLowerCase().includes(q) ||
          (tx.merchant || '').toLowerCase().includes(q) ||
          (tx.id || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [transactions, riskFilter, searchQuery]);

  // Calculate top origin locations/countries
  const topOrigins = useMemo(() => {
    const originMap: Record<string, { count: number; totalVolume: number; maxScore: number; criticalCount: number }> = {};
    filteredTransactions.forEach(tx => {
      const loc = tx.location || 'Unknown Origin';
      if (!originMap[loc]) {
        originMap[loc] = { count: 0, totalVolume: 0, maxScore: 0, criticalCount: 0 };
      }
      originMap[loc].count += 1;
      originMap[loc].totalVolume += tx.amount || 0;
      originMap[loc].maxScore = Math.max(originMap[loc].maxScore, tx.score);
      if (tx.score >= 80 || tx.status === TransactionStatus.BLOCKED) {
        originMap[loc].criticalCount += 1;
      }
    });

    return Object.entries(originMap)
      .map(([location, stats]) => ({ location, ...stats }))
      .sort((a, b) => b.criticalCount - a.criticalCount || b.count - a.count)
      .slice(0, 6);
  }, [filteredTransactions]);

  // Handle 3D Globe Auto Rotation
  useEffect(() => {
    if (projectionType !== 'orthographic' || !isRotating) return;
    const interval = setInterval(() => {
      setRotationAngle(prev => (prev + 0.6) % 360);
    }, 40);
    return () => clearInterval(interval);
  }, [projectionType, isRotating]);

  // Main D3 Rendering Effect
  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;

    const container = containerRef.current;
    const width = container.clientWidth || 900;
    const height = Math.max(450, container.clientHeight || 520);

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    svg.attr('width', width)
       .attr('height', height)
       .attr('viewBox', `0 0 ${width} ${height}`);

    // Create D3 Projection
    let projection: d3.GeoProjection;
    if (projectionType === 'orthographic') {
      projection = d3.geoOrthographic()
        .scale(Math.min(width, height) / 2.3)
        .translate([width / 2, height / 2])
        .rotate([-rotationAngle, -15]);
    } else if (projectionType === 'mercator') {
      projection = d3.geoMercator()
        .scale((width - 1) / 2 / Math.PI * 0.9)
        .translate([width / 2, height / 1.6]);
    } else {
      projection = d3.geoNaturalEarth1()
        .scale(width / 5.2)
        .translate([width / 2, height / 1.9]);
    }

    const pathGenerator = d3.geoPath().projection(projection);

    // Zoom behavior for 2D projections
    const g = svg.append('g').attr('class', 'map-root-group');

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.8, 8])
      .on('zoom', (event) => {
        if (projectionType !== 'orthographic') {
          g.attr('transform', event.transform);
        }
      });

    svg.call(zoom as any);

    // 1. Draw Globe Sphere Background / Graticule
    if (projectionType === 'orthographic') {
      // Globe sphere background
      g.append('circle')
        .attr('cx', width / 2)
        .attr('cy', height / 2)
        .attr('r', Math.min(width, height) / 2.3)
        .attr('fill', '#070b14')
        .attr('stroke', '#1e293b')
        .attr('stroke-width', 1.5);
    }

    // 2. Graticule Lines (Latitude/Longitude Grid)
    if (showGraticule) {
      const graticule = d3.geoGraticule10();
      g.append('path')
        .datum(graticule)
        .attr('d', pathGenerator as any)
        .attr('fill', 'none')
        .attr('stroke', '#1e293b')
        .attr('stroke-width', 0.5)
        .attr('stroke-dasharray', '2,2')
        .attr('opacity', 0.6);
    }

    // 3. Render Landmasses and Country Borders
    if (landGeoJson && countriesGeoJson) {
      // Land fill
      g.append('g')
        .attr('class', 'countries')
        .selectAll('path')
        .data((countriesGeoJson as any).features || [])
        .enter()
        .append('path')
        .attr('d', pathGenerator as any)
        .attr('fill', '#0f172a')
        .attr('stroke', '#1e293b')
        .attr('stroke-width', 0.6)
        .attr('class', 'country-path transition-all duration-200 cursor-pointer')
        .on('mouseover', function () {
          d3.select(this)
            .attr('fill', '#1e293b')
            .attr('stroke', '#3b82f6');
        })
        .on('mouseout', function () {
          d3.select(this)
            .attr('fill', '#0f172a')
            .attr('stroke', '#1e293b');
        });
    }

    // 4. Render Security Operations Center (SOC) Target Hub Node
    const socPos = projection(SOC_HUB_COORDINATES);
    if (socPos && !isNaN(socPos[0]) && !isNaN(socPos[1])) {
      const socGroup = g.append('g').attr('class', 'soc-hub');

      // Pulsing SOC outer rings
      socGroup.append('circle')
        .attr('cx', socPos[0])
        .attr('cy', socPos[1])
        .attr('r', 16)
        .attr('fill', 'none')
        .attr('stroke', '#10b981')
        .attr('stroke-width', 1.5)
        .attr('opacity', 0.4)
        .append('animate')
        .attr('attributeName', 'r')
        .attr('values', '8;24;8')
        .attr('dur', '3s')
        .attr('repeatCount', 'indefinite');

      socGroup.append('circle')
        .attr('cx', socPos[0])
        .attr('cy', socPos[1])
        .attr('r', 6)
        .attr('fill', '#10b981')
        .attr('stroke', '#064e3b')
        .attr('stroke-width', 2);

      socGroup.append('text')
        .attr('x', socPos[0] + 10)
        .attr('y', socPos[1] + 4)
        .attr('fill', '#34d399')
        .attr('font-size', '8px')
        .attr('font-family', 'monospace')
        .attr('font-weight', 'bold')
        .text('DEFENSE SOC HUB');
    }

    // 5. Render Threat Arcs (Bezier curves from Origin Node -> SOC Hub)
    if (showArcs && socPos) {
      const arcGroup = g.append('g').attr('class', 'threat-arcs');

      filteredTransactions.forEach(tx => {
        const originCoords = getCoordinatesForTx(tx);
        const originPos = projection(originCoords);

        if (originPos && !isNaN(originPos[0]) && !isNaN(originPos[1])) {
          // Calculate curved control point for geodesic arc
          const dx = socPos[0] - originPos[0];
          const dy = socPos[1] - originPos[1];
          const dr = Math.sqrt(dx * dx + dy * dy);

          if (dr > 10) {
            const midX = (originPos[0] + socPos[0]) / 2;
            const midY = (originPos[1] + socPos[1]) / 2 - Math.min(dr * 0.35, 90);

            const arcColor = tx.score >= 80 || tx.status === TransactionStatus.BLOCKED
              ? '#f43f5e'
              : tx.score >= 50
                ? '#f59e0b'
                : '#3b82f6';

            const pathData = `M ${originPos[0]},${originPos[1]} Q ${midX},${midY} ${socPos[0]},${socPos[1]}`;

            // Static Arc
            arcGroup.append('path')
              .attr('d', pathData)
              .attr('fill', 'none')
              .attr('stroke', arcColor)
              .attr('stroke-width', tx.score >= 80 ? 1.5 : 0.8)
              .attr('opacity', tx.score >= 80 ? 0.65 : 0.3)
              .attr('stroke-dasharray', tx.score >= 80 ? '4,3' : '3,3');

            // Animated Particle along Arc
            arcGroup.append('circle')
              .attr('r', tx.score >= 80 ? 3 : 2)
              .attr('fill', arcColor)
              .append('animateMotion')
              .attr('path', pathData)
              .attr('dur', `${Math.max(1.8, 4 - (tx.score / 30))}s`)
              .attr('repeatCount', 'indefinite');
          }
        }
      });
    }

    // 6. Render Threat Origin Points (Transaction Nodes)
    const nodeGroup = g.append('g').attr('class', 'threat-nodes');

    filteredTransactions.forEach(tx => {
      const coords = getCoordinatesForTx(tx);
      const pos = projection(coords);

      if (pos && !isNaN(pos[0]) && !isNaN(pos[1])) {
        const isCritical = tx.score >= 80 || tx.status === TransactionStatus.BLOCKED;
        const isSuspicious = tx.score >= 50 && !isCritical;
        const isSelected = selectedTxId === tx.id;

        const color = isCritical ? '#f43f5e' : isSuspicious ? '#f59e0b' : '#10b981';
        const baseRadius = Math.max(4, Math.min(10, 4 + (tx.amount / 1200)));

        const node = nodeGroup.append('g')
          .attr('class', 'threat-node cursor-pointer')
          .on('mouseover', () => setActiveHoverTx(tx))
          .on('mouseout', () => setActiveHoverTx(null))
          .on('click', (e) => {
            e.stopPropagation();
            setActiveModalTx(tx);
            if (onSelectTransaction) onSelectTransaction(tx);
          });

        // Pulsing outer ring for critical threats
        if (showPulse && isCritical) {
          node.append('circle')
            .attr('cx', pos[0])
            .attr('cy', pos[1])
            .attr('r', baseRadius * 1.8)
            .attr('fill', 'none')
            .attr('stroke', color)
            .attr('stroke-width', 1)
            .attr('opacity', 0.7)
            .append('animate')
            .attr('attributeName', 'r')
            .attr('values', `${baseRadius};${baseRadius * 2.8};${baseRadius}`)
            .attr('dur', '2s')
            .attr('repeatCount', 'indefinite');
        }

        // Selected halo indicator
        if (isSelected) {
          node.append('circle')
            .attr('cx', pos[0])
            .attr('cy', pos[1])
            .attr('r', baseRadius + 6)
            .attr('fill', 'none')
            .attr('stroke', '#38bdf8')
            .attr('stroke-width', 2);
        }

        // Main Threat Dot
        node.append('circle')
          .attr('cx', pos[0])
          .attr('cy', pos[1])
          .attr('r', isSelected ? baseRadius + 2 : baseRadius)
          .attr('fill', color)
          .attr('stroke', '#090d16')
          .attr('stroke-width', 1.5)
          .attr('opacity', 0.9);

        // Score Badge overlay for critical items
        if (isCritical) {
          node.append('text')
            .attr('x', pos[0])
            .attr('y', pos[1] + 3)
            .attr('text-anchor', 'middle')
            .attr('fill', '#ffffff')
            .attr('font-size', '7px')
            .attr('font-weight', 'bold')
            .attr('font-family', 'monospace')
            .text(`${tx.score}`);
        }
      }
    });

  }, [
    projectionType,
    rotationAngle,
    showGraticule,
    showArcs,
    showPulse,
    landGeoJson,
    countriesGeoJson,
    filteredTransactions,
    selectedTxId,
    onSelectTransaction
  ]);

  const handleResetMap = useCallback(() => {
    setRotationAngle(0);
    setIsRotating(false);
    setSearchQuery('');
    setRiskFilter('ALL');
  }, []);

  return (
    <div className={`relative bg-slate-950 border border-white/10 rounded-3xl overflow-hidden shadow-2xl flex flex-col ${isFullscreen ? 'fixed inset-0 z-50 rounded-none h-screen w-screen' : 'w-full min-h-[580px]'} ${className}`}>
      
      {/* Top Threat Map Control Header */}
      <div className="p-4 bg-slate-900/90 backdrop-blur-md border-b border-white/10 flex flex-wrap items-center justify-between gap-3 z-10">
        
        {/* Title Badge */}
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
            <Globe className="w-4 h-4 animate-spin-slow" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-black uppercase tracking-widest text-white">Real-Time Global Threat Map</h3>
              <span className="flex items-center gap-1 text-[8px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                <Radio className="w-2.5 h-2.5 animate-pulse" /> LIVE STREAM
              </span>
            </div>
            <p className="text-[9.5px] font-mono text-slate-400">
              d3-geo Spatial Threat Intelligence • {filteredTransactions.length} Origin Vectors Tracked
            </p>
          </div>
        </div>

        {/* Filters & Projection Options */}
        <div className="flex flex-wrap items-center gap-2">
          
          {/* Projection Switcher */}
          <div className="flex bg-slate-950 border border-white/10 rounded-xl p-1 gap-1">
            <button
              onClick={() => { setProjectionType('naturalEarth'); setIsRotating(false); }}
              className={`px-2.5 py-1 rounded-lg text-[8.5px] font-black uppercase tracking-wider transition-all ${
                projectionType === 'naturalEarth' ? 'bg-emerald-500 text-black shadow-md' : 'text-slate-400 hover:text-white'
              }`}
              title="Natural Earth Projection"
            >
              Natural Earth
            </button>
            <button
              onClick={() => { setProjectionType('mercator'); setIsRotating(false); }}
              className={`px-2.5 py-1 rounded-lg text-[8.5px] font-black uppercase tracking-wider transition-all ${
                projectionType === 'mercator' ? 'bg-emerald-500 text-black shadow-md' : 'text-slate-400 hover:text-white'
              }`}
              title="Flat Mercator Projection"
            >
              Mercator
            </button>
            <button
              onClick={() => setProjectionType('orthographic')}
              className={`px-2.5 py-1 rounded-lg text-[8.5px] font-black uppercase tracking-wider transition-all flex items-center gap-1 ${
                projectionType === 'orthographic' ? 'bg-emerald-500 text-black shadow-md' : 'text-slate-400 hover:text-white'
              }`}
              title="3D Globe Orthographic Projection"
            >
              <Compass className="w-3 h-3" />
              3D Globe
            </button>
          </div>

          {/* Risk Level Filter Buttons */}
          <div className="flex bg-slate-950 border border-white/10 rounded-xl p-1 gap-1">
            {(['ALL', 'SUSPICIOUS', 'CRITICAL', 'BLOCKED'] as const).map(lvl => (
              <button
                key={lvl}
                onClick={() => setRiskFilter(lvl)}
                className={`px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-wider transition-all ${
                  riskFilter === lvl
                    ? lvl === 'CRITICAL' || lvl === 'BLOCKED'
                      ? 'bg-rose-500 text-white'
                      : lvl === 'SUSPICIOUS'
                        ? 'bg-amber-500 text-black'
                        : 'bg-blue-500 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search origin city/IP..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-7 pr-3 py-1 bg-slate-950 border border-white/10 rounded-xl text-[9px] font-mono text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500/50 w-36 sm:w-44"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white">
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Fullscreen Toggle */}
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-all"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Command View'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Main Interactive Map Stage */}
      <div ref={containerRef} className="relative flex-1 bg-[#070b14] min-h-[420px] overflow-hidden">
        
        <svg ref={svgRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* 3D Globe Rotation Controller Bar */}
        {projectionType === 'orthographic' && (
          <div className="absolute top-4 left-4 z-10 flex items-center gap-2 bg-slate-900/90 border border-white/10 p-2 rounded-2xl backdrop-blur-md">
            <button
              onClick={() => setIsRotating(!isRotating)}
              className={`p-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider flex items-center gap-1 transition-all ${
                isRotating ? 'bg-emerald-500 text-black' : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {isRotating ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{isRotating ? 'Pause Spin' : 'Rotate Globe'}</span>
            </button>
            <button
              onClick={handleResetMap}
              className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
              title="Reset Globe Angle"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Floating Controls Overlay (Layer Toggles) */}
        <div className="absolute top-4 right-4 z-10 flex flex-col gap-1.5 bg-slate-900/90 border border-white/10 p-2 rounded-2xl backdrop-blur-md text-[8.5px] font-mono text-slate-300">
          <label className="flex items-center gap-2 cursor-pointer hover:text-white">
            <input
              type="checkbox"
              checked={showArcs}
              onChange={(e) => setShowArcs(e.target.checked)}
              className="rounded bg-slate-950 border-white/20 text-emerald-500 focus:ring-0 w-3 h-3"
            />
            <span>Attack Arcs</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer hover:text-white">
            <input
              type="checkbox"
              checked={showPulse}
              onChange={(e) => setShowPulse(e.target.checked)}
              className="rounded bg-slate-950 border-white/20 text-rose-500 focus:ring-0 w-3 h-3"
            />
            <span>Threat Pulse Rings</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer hover:text-white">
            <input
              type="checkbox"
              checked={showGraticule}
              onChange={(e) => setShowGraticule(e.target.checked)}
              className="rounded bg-slate-950 border-white/20 text-blue-500 focus:ring-0 w-3 h-3"
            />
            <span>Lat/Lng Grid</span>
          </label>
        </div>

        {/* Hover Tooltip Box */}
        {activeHoverTx && (
          <div className="absolute bottom-4 left-4 z-20 pointer-events-none bg-slate-900/95 border border-white/15 p-3 rounded-2xl shadow-2xl backdrop-blur-xl max-w-xs space-y-1 text-[9px] font-mono">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
              <span className="font-bold text-slate-200 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-rose-400" />
                {activeHoverTx.location || 'Unknown'}
              </span>
              <span className={`px-1.5 py-0.5 rounded font-black ${
                activeHoverTx.score >= 80 ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 'bg-amber-500/20 text-amber-300'
              }`}>
                Score: {activeHoverTx.score}
              </span>
            </div>
            <div className="text-slate-400 grid grid-cols-2 gap-1 pt-1">
              <div>IP: <span className="text-slate-200">{activeHoverTx.ipAddress}</span></div>
              <div>Amt: <span className="text-emerald-400 font-bold">${activeHoverTx.amount?.toFixed(2)}</span></div>
              <div>Merchant: <span className="text-slate-200 truncate">{activeHoverTx.merchant}</span></div>
              <div>Status: <span className="text-slate-200 uppercase">{activeHoverTx.status}</span></div>
            </div>
          </div>
        )}

        {/* Top Origin Threat Hotspots Sidebar Overlay */}
        <div className="absolute bottom-4 right-4 z-10 bg-slate-900/90 border border-white/10 p-3 rounded-2xl backdrop-blur-md max-w-xs hidden lg:block text-[8.5px] font-mono">
          <div className="flex items-center gap-1.5 mb-2 pb-1 border-b border-white/10 text-slate-300 font-bold uppercase tracking-wider">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
            <span>Top Threat Origins</span>
          </div>
          <div className="space-y-1.5">
            {topOrigins.map((orig, i) => (
              <div key={i} className="flex items-center justify-between gap-3 text-slate-300 bg-white/5 p-1.5 rounded-lg border border-white/5">
                <div className="truncate font-bold text-slate-200">
                  {i + 1}. {orig.location}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-slate-400">{orig.count} txs</span>
                  <span className="text-rose-400 font-bold">${orig.totalVolume.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Attack Ticker Footer */}
      <div className="bg-slate-900 border-t border-white/10 p-2.5 flex items-center justify-between gap-4 text-[9px] font-mono z-10 overflow-x-auto">
        <div className="flex items-center gap-2 shrink-0 text-rose-400 font-bold uppercase tracking-wider">
          <Zap className="w-3.5 h-3.5 animate-pulse" />
          <span>Real-time Attack Feed:</span>
        </div>
        <div className="flex items-center gap-6 overflow-x-auto text-slate-300 whitespace-nowrap">
          {filteredTransactions.slice(0, 5).map((tx, idx) => (
            <div key={idx} className="flex items-center gap-2 bg-white/5 px-2.5 py-1 rounded-lg border border-white/5 shrink-0">
              <span className="text-slate-400">[{tx.id.substring(0, 8)}]</span>
              <span className="text-white font-bold">{tx.location}</span>
              <span className="text-slate-400">({tx.ipAddress})</span>
              <span className="text-amber-300">${tx.amount?.toFixed(0)}</span>
              <span className={`px-1 py-0.2 rounded font-black text-[8px] ${
                tx.score >= 80 ? 'bg-rose-500 text-white' : 'bg-slate-700 text-slate-200'
              }`}>
                Risk {tx.score}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Detailed Threat Modal (When clicking a threat origin node) */}
      {activeModalTx && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-white/15 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 font-mono text-slate-200 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-rose-400">
                <ShieldAlert className="w-5 h-5" />
                <h4 className="text-xs font-black uppercase tracking-wider text-white">Forensic Threat Origin Card</h4>
              </div>
              <button
                onClick={() => setActiveModalTx(null)}
                className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-[10px]">
              <div className="grid grid-cols-2 gap-2 bg-white/5 p-3 rounded-2xl border border-white/5">
                <div>
                  <span className="text-slate-500 uppercase text-[8px]">Transaction ID</span>
                  <div className="font-bold text-white">{activeModalTx.id}</div>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[8px]">Origin Location</span>
                  <div className="font-bold text-emerald-400">{activeModalTx.location}</div>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[8px]">Origin IP Address</span>
                  <div className="font-bold text-slate-200">{activeModalTx.ipAddress}</div>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[8px]">Risk Score</span>
                  <div className={`font-black ${activeModalTx.score >= 80 ? 'text-rose-400' : 'text-amber-400'}`}>
                    {activeModalTx.score} / 100
                  </div>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[8px]">Merchant</span>
                  <div className="font-bold text-white truncate">{activeModalTx.merchant}</div>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[8px]">Amount</span>
                  <div className="font-bold text-emerald-400">${activeModalTx.amount?.toFixed(2)}</div>
                </div>
              </div>

              {activeModalTx.reasons && activeModalTx.reasons.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[8px] font-bold uppercase text-slate-400">Flagged Threat Reasons</span>
                  <div className="flex flex-wrap gap-1">
                    {activeModalTx.reasons.map((r, i) => (
                      <span key={i} className="px-2 py-0.5 bg-rose-500/15 border border-rose-500/30 text-rose-300 rounded-md text-[8.5px]">
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-white/10">
              {onInterdictIp && activeModalTx.ipAddress && (
                <button
                  onClick={() => {
                    onInterdictIp(activeModalTx.ipAddress);
                    setActiveModalTx(null);
                  }}
                  className="px-3 py-1.5 bg-rose-500 hover:bg-rose-600 text-white font-black text-[9px] uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5"
                >
                  <Lock className="w-3 h-3" />
                  Interdict IP Address
                </button>
              )}
              {onSelectTransaction && (
                <button
                  onClick={() => {
                    onSelectTransaction(activeModalTx);
                    setActiveModalTx(null);
                  }}
                  className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-black font-black text-[9px] uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5"
                >
                  <ArrowUpRight className="w-3 h-3" />
                  Inspect In Forensics
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
