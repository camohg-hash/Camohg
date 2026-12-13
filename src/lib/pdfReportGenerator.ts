import jsPDF from 'jspdf';
import { Transaction, Analyst } from '../../types';
import { VelocityReportResult } from '../../services/geminiService';

export interface SevenDayTrendPDFParams {
  dayBuckets: any[];
  aggregateStats: {
    totalFlagged: number;
    totalExposure: number;
    totalPrevented: number;
    totalBlocked: number;
    avgRiskScore: number;
    trendVelocityPct: number;
    peakDay: any;
  };
  emergingCampaigns: any[];
  channelFilter: string;
  regionFilter?: string;
  transactions: Transaction[];
  analystName?: string;
  aiBriefing?: string | null;
}

export const generateSevenDayTrendPDF = ({
  dayBuckets,
  aggregateStats,
  emergingCampaigns,
  channelFilter,
  regionFilter = 'GLOBAL',
  transactions,
  analystName,
  aiBriefing
}: SevenDayTrendPDFParams) => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = 15;

  // Header Banner
  doc.setFillColor(15, 23, 42); // dark slate background #0f172a
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(244, 63, 94); // rose-500
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('DEFINE A+ AI DEFENSE SYSTEM', 14, 11);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('7-DAY FRAUD TREND & CAMPAIGN FORENSICS REPORT', 14, 17);

  doc.setTextColor(148, 163, 184); // slate-400
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  const nowStr = new Date().toLocaleString();
  doc.text(`Generated: ${nowStr} | Classification: STRICTLY CONFIDENTIAL / FORENSIC AUDIT`, 14, 22.5);

  // Top right metadata
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.text(`Lead Analyst: ${analystName || 'Security Operations Team'}`, pageWidth - 14, 9, { align: 'right' });
  doc.setTextColor(148, 163, 184);
  doc.text(`Region: ${regionFilter.toUpperCase()} | Channel: ${channelFilter.toUpperCase()}`, pageWidth - 14, 15, { align: 'right' });
  doc.text(`7-Day Velocity: ${aggregateStats.trendVelocityPct >= 0 ? '+' : ''}${aggregateStats.trendVelocityPct}%`, pageWidth - 14, 21, { align: 'right' });

  y = 34;

  // 1. Executive Summary & Key Dataset Metrics Card
  doc.setFillColor(241, 245, 249); // slate-100
  doc.rect(14, y, pageWidth - 28, 22, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(14, y, pageWidth - 28, 22, 'S');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  
  doc.text(`7-Day Flagged Txs: ${aggregateStats.totalFlagged}`, 18, y + 6);
  doc.text(`Financial Exposure: $${aggregateStats.totalExposure.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, 74, y + 6);
  doc.text(`Avg Risk Score: ${aggregateStats.avgRiskScore}%`, 142, y + 6);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Interdicted / Prevented: $${aggregateStats.totalPrevented.toLocaleString('en-US', { minimumFractionDigits: 2 })} (${aggregateStats.totalBlocked} blocked)`, 18, y + 13);
  
  const blockRate = Math.round((aggregateStats.totalBlocked / (aggregateStats.totalFlagged || 1)) * 100);
  doc.text(`Interdiction Rate: ${blockRate}%`, 142, y + 13);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(225, 29, 72); // rose
  const peakDayLabel = aggregateStats.peakDay?.dayLabel || 'Day 0';
  const peakFlagged = aggregateStats.peakDay?.flaggedCount || 0;
  const peakAmount = (aggregateStats.peakDay?.flaggedAmount || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
  doc.text(`Peak Velocity Day: ${peakDayLabel} (${peakFlagged} flagged, $${peakAmount} at-risk)`, 18, y + 19);

  y += 28;

  // 2. Daily Trajectory & Day-over-Day Breakdown Table
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('1. Seven-Day Daily Trajectory & Velocity Breakdown', 14, y);
  y += 4.5;

  // Table header
  doc.setFillColor(30, 41, 59); // slate-800
  doc.rect(14, y, pageWidth - 28, 5.5, 'F');
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);

  doc.text('DATE / DAY', 16, y + 4);
  doc.text('TOTAL TX', 46, y + 4);
  doc.text('FLAGGED', 66, y + 4);
  doc.text('DOD %', 86, y + 4);
  doc.text('BLOCKED', 104, y + 4);
  doc.text('EXPOSURE ($)', 124, y + 4);
  doc.text('AVG SCORE', 152, y + 4);
  doc.text('TOP VECTOR', 172, y + 4);

  y += 5.5;

  // Table rows
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);

  dayBuckets.forEach((bucket: any, idx: number) => {
    if (idx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, y, pageWidth - 28, 5, 'F');
    }

    doc.setTextColor(15, 23, 42);
    doc.text(`${bucket.dayLabel} (${bucket.dateKey})`, 16, y + 3.5);
    doc.text(`${bucket.totalCount}`, 46, y + 3.5);

    // Flagged count
    if (bucket.isPeakDay) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(225, 29, 72);
      doc.text(`${bucket.flaggedCount} *PEAK*`, 66, y + 3.5);
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(`${bucket.flaggedCount}`, 66, y + 3.5);
    }

    // DoD %
    if (bucket.dodGrowthRate > 0) {
      doc.setTextColor(225, 29, 72);
      doc.text(`+${bucket.dodGrowthRate}%`, 86, y + 3.5);
    } else if (bucket.dodGrowthRate < 0) {
      doc.setTextColor(16, 185, 129);
      doc.text(`${bucket.dodGrowthRate}%`, 86, y + 3.5);
    } else {
      doc.setTextColor(100, 116, 139);
      doc.text(`0%`, 86, y + 3.5);
    }

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    doc.text(`${bucket.blockedCount}`, 104, y + 3.5);
    doc.text(`$${(bucket.flaggedAmount || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}`, 124, y + 3.5);

    // Risk score
    if (bucket.avgRiskScore >= 75) {
      doc.setTextColor(225, 29, 72);
      doc.setFont('helvetica', 'bold');
    } else if (bucket.avgRiskScore >= 50) {
      doc.setTextColor(217, 119, 6);
      doc.setFont('helvetica', 'bold');
    } else {
      doc.setTextColor(16, 185, 129);
      doc.setFont('helvetica', 'normal');
    }
    doc.text(`${bucket.avgRiskScore}%`, 152, y + 3.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text((bucket.topAttackVector || 'General').substring(0, 15), 172, y + 3.5);

    y += 5;
  });

  y += 4;

  // 3. Emerging Campaign Clusters Section
  if (emergingCampaigns && emergingCampaigns.length > 0) {
    if (y > pageHeight - 40) {
      doc.addPage();
      y = 15;
    }

    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('2. Coordinated Attack Campaigns & Cluster Analysis', 14, y);
    y += 4.5;

    emergingCampaigns.forEach((camp: any) => {
      if (y > pageHeight - 25) {
        doc.addPage();
        y = 15;
      }

      doc.setFillColor(241, 245, 249);
      doc.rect(14, y, pageWidth - 28, 16, 'F');
      doc.setDrawColor(203, 213, 225);
      doc.rect(14, y, pageWidth - 28, 16, 'S');

      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(225, 29, 72);
      doc.text(`[${camp.codename}] ${camp.name}`, 18, y + 4.5);

      doc.setFontSize(7);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(camp.threatLevel === 'CRITICAL' ? 225 : 217, camp.threatLevel === 'CRITICAL' ? 29 : 119, camp.threatLevel === 'CRITICAL' ? 72 : 6);
      doc.text(`Threat: ${camp.threatLevel} | Status: ${camp.status} (+${camp.growthPct}% 7D)`, pageWidth - 18, y + 4.5, { align: 'right' });

      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      doc.text(`Typology: ${camp.typology} | Flagged Volume: ${camp.totalFlagged} txs | Exposure: $${(camp.financialExposure || 0).toLocaleString('en-US')} | Accounts: ${camp.affectedAccountsCount}`, 18, y + 9);

      doc.setFont('helvetica', 'italic');
      doc.setTextColor(15, 23, 42);
      doc.text(`Containment: ${camp.recommendedAction} (Rule: ${camp.ruleToDeploy})`, 18, y + 13.5);

      y += 18.5;
    });
  }

  y += 2;

  // 4. AI Strategic Forensic Briefing / Recommendations
  if (aiBriefing) {
    if (y > pageHeight - 45) {
      doc.addPage();
      y = 15;
    }

    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('3. Gemini AI 7-Day Forensic Synthesis & Directive Plan', 14, y);
    y += 4.5;

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);

    const briefLines = doc.splitTextToSize(aiBriefing, pageWidth - 28);
    for (const line of briefLines) {
      if (y > pageHeight - 15) {
        doc.addPage();
        y = 15;
      }
      doc.text(line, 14, y);
      y += 3.8;
    }
    y += 4;
  }

  // 5. Critical Sample Transactions Table (Top Risk in 7-Day Window)
  if (transactions && transactions.length > 0) {
    if (y > pageHeight - 50) {
      doc.addPage();
      y = 15;
    }

    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`${aiBriefing ? '4' : '3'}. High-Risk 7-Day Transaction Audit Sample`, 14, y);
    y += 4.5;

    // Table Header
    doc.setFillColor(30, 41, 59);
    doc.rect(14, y, pageWidth - 28, 5.5, 'F');
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);

    doc.text('TX ID', 16, y + 4);
    doc.text('USER ID', 42, y + 4);
    doc.text('MERCHANT', 75, y + 4);
    doc.text('AMOUNT', 125, y + 4);
    doc.text('SCORE', 150, y + 4);
    doc.text('LOCATION / CHANNEL', 170, y + 4);

    y += 5.5;

    const topTxs = [...transactions].sort((a, b) => b.score - a.score).slice(0, 8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);

    topTxs.forEach((tx, idx) => {
      if (y > pageHeight - 15) {
        doc.addPage();
        y = 15;
      }

      if (idx % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(14, y, pageWidth - 28, 5, 'F');
      }

      doc.setTextColor(15, 23, 42);
      doc.text(tx.id.substring(0, 10), 16, y + 3.5);
      doc.text(tx.userId.substring(0, 14), 42, y + 3.5);
      doc.text(tx.merchant.substring(0, 22), 75, y + 3.5);
      doc.text(`$${tx.amount.toFixed(2)}`, 125, y + 3.5);

      if (tx.score >= 80) {
        doc.setTextColor(225, 29, 72);
        doc.setFont('helvetica', 'bold');
      } else if (tx.score >= 50) {
        doc.setTextColor(217, 119, 6);
        doc.setFont('helvetica', 'bold');
      } else {
        doc.setTextColor(16, 185, 129);
        doc.setFont('helvetica', 'normal');
      }
      doc.text(`${tx.score}%`, 150, y + 3.5);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      const locStr = `${tx.location || 'US'} (${tx.channel || 'Direct'})`;
      doc.text(locStr.substring(0, 24), 170, y + 3.5);

      y += 5;
    });
  }

  // Footer on all pages
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, pageHeight - 10, pageWidth - 14, pageHeight - 10);

    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text('DEFINE A+ AI Forensic Intelligence Engine — 7-Day Trend & Campaign Report', 14, pageHeight - 6);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 6, { align: 'right' });
  }

  const dateStr = new Date().toISOString().split('T')[0];
  doc.save(`forensic_7day_trend_report_${channelFilter.toLowerCase()}_${dateStr}.pdf`);
};

export const generateVelocityPDF = (
  transactions: Transaction[],
  velocityFilter: string,
  velocityViewMode: string,
  thresholds: { score: number; volume: number; enabled: boolean },
  aiReport: VelocityReportResult,
  analyst: Analyst | null
) => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = 15;

  // Header Banner
  doc.setFillColor(15, 23, 42); // dark slate background #0f172a
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(244, 63, 94); // rose-500
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('DEFINE A+ AI DEFENSE SYSTEM', 14, 11);

  const isDossier = velocityFilter.startsWith('EVIDENCE_DOSSIER');
  const targetCaseId = isDossier ? velocityFilter.replace('EVIDENCE_DOSSIER_', '') : '';

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(isDossier ? 'FORENSIC EVIDENCE DOSSIER REPORT' : 'FORENSIC ACTIVITY VELOCITY REPORT', 14, 17);

  doc.setTextColor(148, 163, 184); // slate-400
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  const nowStr = new Date().toLocaleString();
  doc.text(`Generated: ${nowStr} | Security Level: ${isDossier ? 'CONFIDENTIAL // CASE EVIDENCE VAULT' : 'RESTRICTED / AI-AUDITED'}`, 14, 22.5);

  // Top right metadata
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.text(`Analyst: ${analyst ? analyst.name : 'System Security Lead'}`, pageWidth - 14, 11, { align: 'right' });
  doc.setTextColor(148, 163, 184);
  doc.text(isDossier ? `Target Case: ${targetCaseId}` : `Filter: ${velocityFilter} | View: ${velocityViewMode.toUpperCase()}`, pageWidth - 14, 17, { align: 'right' });
  doc.text(`Thresholds: ${thresholds.enabled ? `Risk >= ${thresholds.score}, Vol >= ${thresholds.volume}` : 'Disabled'}`, pageWidth - 14, 22.5, { align: 'right' });

  y = 34;

  // Key Dataset Metrics Box
  doc.setFillColor(241, 245, 249); // slate-100
  doc.rect(14, y, pageWidth - 28, 18, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(14, y, pageWidth - 28, 18, 'S');

  const totalAmount = transactions.reduce((sum, tx) => sum + (tx.amount || 0), 0);
  const criticalCount = transactions.filter(tx => tx.score >= 80).length;
  const highCount = transactions.filter(tx => tx.score >= 50 && tx.score < 80).length;

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  
  doc.text(`Total Records: ${transactions.length}`, 18, y + 6.5);
  doc.text(`Total Volume: $${totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, 68, y + 6.5);
  doc.text(`Critical Threats (>=80): ${criticalCount}`, 130, y + 6.5);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`High Risk (50-79): ${highCount}`, 18, y + 13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(225, 29, 72);
  doc.text(`Verdict: ${aiReport.complianceVerdict}`, 68, y + 13);

  y += 24;

  // Section 1: Gemini AI Executive Intelligence Briefing
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('1. Gemini 3.7 AI Executive Intelligence Briefing', 14, y);
  y += 4.5;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);

  const execLines = doc.splitTextToSize(aiReport.executiveSummary, pageWidth - 28);
  doc.text(execLines, 14, y);
  y += execLines.length * 4 + 4;

  // Section 2: Technical Threat & Anomaly Assessment
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('2. Technical Threat & Anomaly Assessment', 14, y);
  y += 4.5;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);

  const threatLines = doc.splitTextToSize(aiReport.threatAssessment, pageWidth - 28);
  doc.text(threatLines, 14, y);
  y += threatLines.length * 4 + 4;

  // Section 3: Key Risk Patterns
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('3. Key Risk Patterns & Velocity Anomalies', 14, y);
  y += 4.5;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  aiReport.keyRiskPatterns.forEach((pattern) => {
    if (y > pageHeight - 20) {
      doc.addPage();
      y = 15;
    }
    const patLines = doc.splitTextToSize(`•  ${pattern}`, pageWidth - 32);
    doc.text(patLines, 18, y);
    y += patLines.length * 3.8 + 1.5;
  });

  y += 3;

  // Section 4: Forensic Operational Recommendations
  if (y > pageHeight - 35) {
    doc.addPage();
    y = 15;
  }
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('4. Recommended Forensic Action Items', 14, y);
  y += 4.5;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  aiReport.forensicRecommendations.forEach((rec) => {
    if (y > pageHeight - 20) {
      doc.addPage();
      y = 15;
    }
    const recLines = doc.splitTextToSize(`[ACTION] ${rec}`, pageWidth - 32);
    doc.text(recLines, 18, y);
    y += recLines.length * 3.8 + 1.5;
  });

  y += 4;

  // Section 5: Top High-Risk Transactions Table
  if (y > pageHeight - 50) {
    doc.addPage();
    y = 15;
  }

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('5. High-Risk Transaction Audit Sample', 14, y);
  y += 5;

  // Table Header
  doc.setFillColor(30, 41, 59);
  doc.rect(14, y, pageWidth - 28, 5.5, 'F');
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);

  doc.text('TX ID', 16, y + 4);
  doc.text('USER ID', 42, y + 4);
  doc.text('MERCHANT', 75, y + 4);
  doc.text('AMOUNT', 125, y + 4);
  doc.text('SCORE', 150, y + 4);
  doc.text('LOCATION / IP', 170, y + 4);

  y += 5.5;

  // Table Rows (Top 8 highest scoring)
  const topRows = [...transactions].sort((a, b) => b.score - a.score).slice(0, 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);

  topRows.forEach((tx, idx) => {
    if (y > pageHeight - 15) {
      doc.addPage();
      y = 15;
    }

    if (idx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, y, pageWidth - 28, 5, 'F');
    }

    doc.setTextColor(15, 23, 42);
    doc.text(tx.id.substring(0, 10), 16, y + 3.5);
    doc.text(tx.userId.substring(0, 14), 42, y + 3.5);
    doc.text(tx.merchant.substring(0, 22), 75, y + 3.5);
    doc.text(`$${tx.amount.toFixed(2)}`, 125, y + 3.5);

    // Score styling
    if (tx.score >= 80) {
      doc.setTextColor(225, 29, 72); // Rose
      doc.setFont('helvetica', 'bold');
    } else if (tx.score >= 50) {
      doc.setTextColor(217, 119, 6); // Amber
      doc.setFont('helvetica', 'bold');
    } else {
      doc.setTextColor(16, 185, 129); // Emerald
      doc.setFont('helvetica', 'normal');
    }
    doc.text(`${tx.score}%`, 150, y + 3.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    const locStr = `${tx.location || 'US'} (${tx.ipAddress || 'Internal'})`;
    doc.text(locStr.substring(0, 24), 170, y + 3.5);

    y += 5;
  });

  // Footer on all pages
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, pageHeight - 10, pageWidth - 14, pageHeight - 10);

    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text('DEFINE A+ AI Forensic Intelligence Engine — Confidential Automated Report', 14, pageHeight - 6);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 6, { align: 'right' });
  }

  const filename = isDossier
    ? `forensic_evidence_dossier_${targetCaseId.toLowerCase()}_${new Date().toISOString().split('T')[0]}.pdf`
    : `forensic_velocity_report_${velocityFilter.toLowerCase()}_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(filename);
};

export interface LedgerForensicPDFParams {
  transactions: Transaction[];
  filterSummary: {
    searchTerm?: string;
    selectedTypes: string[];
    hideClosed: boolean;
    classification?: string | null;
    groupBy: string;
    totalAvailable: number;
  };
  aiReport: VelocityReportResult;
  analyst: Analyst | null;
}

export const generateLedgerForensicPDF = ({
  transactions,
  filterSummary,
  aiReport,
  analyst
}: LedgerForensicPDFParams) => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = 15;

  // Header Banner
  doc.setFillColor(15, 23, 42); // dark slate #0f172a
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(16, 185, 129); // emerald-500
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('DEFINE A+ AI DEFENSE SYSTEM', 14, 11);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('UNIFIED ACTIVITY LEDGER — FORENSIC AUDIT REPORT', 14, 17);

  doc.setTextColor(148, 163, 184); // slate-400
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  const nowStr = new Date().toLocaleString();
  doc.text(`Generated: ${nowStr} | Classification: STRICTLY CONFIDENTIAL / FORENSIC AUDIT`, 14, 22.5);

  // Top right metadata
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.text(`Lead Analyst: ${analyst ? analyst.name : 'System Security Lead'}`, pageWidth - 14, 11, { align: 'right' });
  doc.setTextColor(148, 163, 184);
  const filterDesc = [
    filterSummary.searchTerm ? `Query: "${filterSummary.searchTerm}"` : '',
    filterSummary.selectedTypes.length > 0 ? `Types: ${filterSummary.selectedTypes.join(',')}` : '',
    filterSummary.groupBy !== 'none' ? `Group: ${filterSummary.groupBy}` : 'Flat View'
  ].filter(Boolean).join(' | ') || 'All Transactions';
  doc.text(filterDesc.substring(0, 48), pageWidth - 14, 17, { align: 'right' });
  doc.text(`Events: ${transactions.length} of ${filterSummary.totalAvailable} | Status: ${filterSummary.hideClosed ? 'Active Only' : 'All'}`, pageWidth - 14, 22.5, { align: 'right' });

  y = 34;

  // Key Dataset Metrics Box
  doc.setFillColor(241, 245, 249); // slate-100
  doc.rect(14, y, pageWidth - 28, 20, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(14, y, pageWidth - 28, 20, 'S');

  const totalAmount = transactions.reduce((sum, tx) => sum + (tx.amount || 0), 0);
  const criticalCount = transactions.filter(tx => tx.score >= 80).length;
  const highCount = transactions.filter(tx => tx.score >= 50 && tx.score < 80).length;
  const avgScore = transactions.length > 0
    ? Math.round(transactions.reduce((sum, tx) => sum + tx.score, 0) / transactions.length)
    : 0;

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  
  doc.text(`Displayed Events: ${transactions.length}`, 18, y + 6.5);
  doc.text(`Financial Exposure: $${totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, 68, y + 6.5);
  doc.text(`Critical Threats (>=80): ${criticalCount}`, 138, y + 6.5);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`High Risk (50-79): ${highCount} | Avg Threat Index: ${avgScore}%`, 18, y + 14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(225, 29, 72);
  doc.text(`Compliance Verdict: ${aiReport.complianceVerdict}`, 115, y + 14);

  y += 26;

  // Section 1: AI Executive Intelligence Briefing
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('1. Gemini AI Executive Forensic Briefing', 14, y);
  y += 4.5;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);

  const execLines = doc.splitTextToSize(aiReport.executiveSummary, pageWidth - 28);
  doc.text(execLines, 14, y);
  y += execLines.length * 4 + 4;

  // Section 2: Technical Threat & Typology Assessment
  if (y > pageHeight - 35) {
    doc.addPage();
    y = 15;
  }
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('2. Technical Threat & Typology Assessment', 14, y);
  y += 4.5;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);

  const threatLines = doc.splitTextToSize(aiReport.threatAssessment, pageWidth - 28);
  doc.text(threatLines, 14, y);
  y += threatLines.length * 4 + 4;

  // Section 3: Recommended Forensic Action Items
  if (y > pageHeight - 35) {
    doc.addPage();
    y = 15;
  }
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('3. Recommended Forensic Mitigation Protocols', 14, y);
  y += 4.5;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  aiReport.forensicRecommendations.forEach((rec) => {
    if (y > pageHeight - 18) {
      doc.addPage();
      y = 15;
    }
    const recLines = doc.splitTextToSize(`[PROTOCOL] ${rec}`, pageWidth - 32);
    doc.text(recLines, 18, y);
    y += recLines.length * 3.8 + 1.5;
  });

  y += 5;

  // Section 4: Displayed Transactions with AI-driven Forensic Analysis Summaries
  if (y > pageHeight - 45) {
    doc.addPage();
    y = 15;
  }

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('4. Detailed Forensic Ledger Records & AI Summaries', 14, y);
  y += 5;

  // Table Column Header
  doc.setFillColor(30, 41, 59);
  doc.rect(14, y, pageWidth - 28, 5.5, 'F');
  doc.setFontSize(6.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);

  doc.text('TX ID', 16, y + 4);
  doc.text('ENTITY / MERCHANT', 46, y + 4);
  doc.text('TYPE / METHOD', 95, y + 4);
  doc.text('AMOUNT', 130, y + 4);
  doc.text('SCORE', 152, y + 4);
  doc.text('STATUS', 170, y + 4);

  y += 6;

  // Render transactions with their AI analysis summaries
  const displayedSample = transactions.slice(0, 60);

  displayedSample.forEach((tx, idx) => {
    if (y > pageHeight - 22) {
      doc.addPage();
      y = 15;
      doc.setFillColor(30, 41, 59);
      doc.rect(14, y, pageWidth - 28, 5.5, 'F');
      doc.setFontSize(6.8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 255, 255);
      doc.text('TX ID', 16, y + 4);
      doc.text('ENTITY / MERCHANT', 46, y + 4);
      doc.text('TYPE / METHOD', 95, y + 4);
      doc.text('AMOUNT', 130, y + 4);
      doc.text('SCORE', 152, y + 4);
      doc.text('STATUS', 170, y + 4);
      y += 6;
    }

    const isEven = idx % 2 === 0;
    doc.setFillColor(isEven ? 248 : 255, isEven ? 250 : 255, isEven ? 252 : 255);
    
    // Calculate AI summary text
    let aiSummaryText = tx.annotation
      ? `AI Summary / Case: ${tx.annotation}`
      : tx.reasons && tx.reasons.length > 0
        ? `AI Threat Signals: ${tx.reasons.join(', ')}`
        : `AI Intelligence: Routine baseline pattern. AI Risk index ${tx.score}%. No behavioral anomalies detected.`;

    if (tx.isSkimmingRisk) aiSummaryText += ' [CRITICAL: ATM SKIMMING RISK DETECTED]';
    if (tx.isPinCompromised) aiSummaryText += ' [SECURITY ALERT: PIN COMPROMISE SIGNAL]';
    if (tx.atmData) aiSummaryText += ` [Terminal: ${tx.atmData.atmLocationId}, Timing: ${tx.atmData.insertionTiming}ms]`;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    const summaryLines = doc.splitTextToSize(aiSummaryText, pageWidth - 36);
    const rowHeight = 6 + summaryLines.length * 3.2;

    doc.rect(14, y, pageWidth - 28, rowHeight, 'F');

    // Main line
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(tx.id.substring(0, 16), 16, y + 4);

    doc.setFont('helvetica', 'normal');
    doc.text((tx.merchant || 'Unknown').substring(0, 24), 46, y + 4);
    doc.text((tx.type || 'N/A').substring(0, 16), 95, y + 4);
    doc.text(`$${(tx.amount || 0).toFixed(2)}`, 130, y + 4);

    // Score badge
    if (tx.score >= 80) {
      doc.setTextColor(225, 29, 72); // Rose
      doc.setFont('helvetica', 'bold');
    } else if (tx.score >= 50) {
      doc.setTextColor(217, 119, 6); // Amber
      doc.setFont('helvetica', 'bold');
    } else {
      doc.setTextColor(16, 185, 129); // Emerald
      doc.setFont('helvetica', 'normal');
    }
    doc.text(`${tx.score}%`, 152, y + 4);

    // Status
    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'normal');
    doc.text((tx.status || 'PROCESSED').toUpperCase(), 170, y + 4);

    // Sub-line: AI Summary
    doc.setFontSize(6.2);
    doc.setFont('helvetica', 'italic');
    if (tx.score >= 80 || tx.isSkimmingRisk || tx.isPinCompromised) {
      doc.setTextColor(190, 18, 60);
    } else {
      doc.setTextColor(71, 85, 105);
    }
    doc.text(summaryLines, 20, y + 7.5);

    y += rowHeight + 1.2;
  });

  if (transactions.length > displayedSample.length) {
    if (y > pageHeight - 15) {
      doc.addPage();
      y = 15;
    }
    doc.setFontSize(7);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(100, 116, 139);
    doc.text(`[Note: Additional ${transactions.length - displayedSample.length} transactions truncated for executive document format. All ${transactions.length} records available via full CSV export.]`, 16, y + 4);
    y += 8;
  }

  // Footer on all pages
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, pageHeight - 10, pageWidth - 14, pageHeight - 10);

    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text('DEFINE A+ AI Forensic Intelligence Engine — Unified Activity Ledger Audit Dossier', 14, pageHeight - 6);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 6, { align: 'right' });
  }

  const dateStr = new Date().toISOString().split('T')[0];
  doc.save(`unified_activity_ledger_forensic_report_${dateStr}.pdf`);
};
