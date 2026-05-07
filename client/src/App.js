import React, { useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SAMPLE_NOTES = `Project: Vendor Cloud Migration Assessment — Phase 2 Review
Date: May 6, 2026
Attendees: Rachel (Engagement Manager), Tom (Senior Consultant), Priya (IT Risk Analyst), David (Client — VP of Technology, Meridian Financial), Sandra (Client — IT Compliance Lead)

- Rachel opened by summarizing the scope: the team is mid-way through assessing Meridian Financial's migration of core transaction processing systems from on-premise infrastructure to a third-party cloud provider (AWS).

- Tom presented findings from the access control review. It was noted that 14 user accounts with privileged access to the production environment have not been reviewed or recertified in over 12 months, which is inconsistent with Meridian's own access management policy. This was flagged as a high-priority finding. David acknowledged the gap and confirmed that an access recertification process needs to be established immediately. Tom to document this as a formal risk observation by end of week.

- Priya raised a concern regarding change management controls. Several recent changes to the cloud environment were deployed without documented approvals or rollback procedures, creating risk of undetected errors in production. Sandra confirmed this was a known gap and that the internal change advisory board process has not been consistently followed since the migration began. Priya to include this in the IT General Controls findings report.

- The team discussed the status of the SOC 2 Type II report from Meridian's cloud hosting vendor. The most recent report is dated 18 months ago and does not cover the infrastructure currently in scope. Rachel flagged this as a third-party risk issue — without a current SOC report, Meridian cannot rely on the vendor's controls as part of their own compliance posture. David to follow up with the vendor procurement team to obtain an updated report or bridge letter by April 25.

- Sandra raised a question about data residency — it has not been confirmed whether all customer financial data processed through the new cloud environment remains within Canada, which may have implications under PIPEDA. This is currently an open issue. Rachel and Priya to review data flow diagrams and escalate to the legal team if residency cannot be confirmed.

- The team has not yet finalized the control testing approach for backup and recovery procedures. A decision is needed on whether to conduct a live recovery test or review documentation only given timeline constraints. Rachel to present options to the client steering committee by April 18.

- Tom noted that the draft IT risk assessment report is due to the client on May 2. Current status is Amber — core findings are documented but the access control and change management sections need to be finalized. All team members to complete their sections by April 28 to allow time for internal review.

- Next check-in scheduled for April 15. Rachel to circulate updated agenda and revised project timeline by April 11.`;

const OUTPUT_TYPES = [
  { id: 'raid', label: 'RAID Log' },
  { id: 'executive', label: 'Executive Summary' },
  { id: 'memo', label: 'Risk Memo' },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getTypeLabel(id) {
  const found = OUTPUT_TYPES.find((t) => t.id === id);
  return found ? found.label : id;
}

function formatTimestamp(date) {
  if (!date) return '';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateLong(date) {
  if (!date) return '';
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function parseRaidTable(text) {
  const lines = text.split('\n').filter((line) => {
    const trimmed = line.trim();
    return (
      trimmed.length > 0 &&
      !/^[-|+\s]+$/.test(trimmed) &&
      !trimmed.startsWith('```')
    );
  });
  return lines
    .map((line) =>
      line
        .split('|')
        .map((cell) => cell.trim())
        .filter((cell) => cell !== '')
    )
    .filter((row) => row.length > 0);
}

function extractProjectName(notes) {
  if (!notes) return null;
  const lines = notes.split('\n').map((l) => l.trim()).filter(Boolean);
  for (const line of lines.slice(0, 6)) {
    const m = line.match(/^project[:\s]+(.+)/i);
    if (m) return m[1].trim();
  }
  return null;
}

function sanitizeForPDF(str) {
  if (!str) return '';
  return str
    .replace(/—/g, ' - ')       // em dash
    .replace(/–/g, '-')          // en dash
    .replace(/[‘’]/g, "'")  // curly single quotes
    .replace(/[“”]/g, '"')  // curly double quotes
    .replace(/•/g, '-')          // bullet
    .replace(/·/g, '-')          // middle dot
    .replace(/[^\x00-\x7F]/g, '');   // strip all remaining non-ASCII (incl. emoji)
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function PriorityBadge({ value }) {
  const v = (value || '').toLowerCase();
  let bg, color;
  if (v === 'high')        { bg = '#FDECEA'; color = '#9B2335'; }
  else if (v === 'medium') { bg = '#FDF3E3'; color = '#92600A'; }
  else if (v === 'low')    { bg = '#EAF2EE'; color = '#3D6B5A'; }
  else return <span>{value}</span>;

  return (
    <span style={{
      display: 'inline-block',
      padding: '2px 10px',
      borderRadius: 20,
      fontSize: 11,
      fontWeight: 600,
      background: bg,
      color,
      letterSpacing: '0.03em',
      fontFamily: "'DM Sans', sans-serif",
      whiteSpace: 'nowrap',
    }}>
      {value}
    </span>
  );
}

function TypeCell({ value }) {
  const v = (value || '').toLowerCase();
  let color;
  if (v === 'risk')          color = '#9B2335';
  else if (v === 'action')   color = '#2255A4';
  else if (v === 'issue')    color = '#92600A';
  else if (v === 'decision') color = '#3D6B5A';
  else                       color = '#6B6B67';

  return (
    <span style={{ fontWeight: 600, color, fontSize: 13, fontFamily: "'DM Sans', sans-serif" }}>
      {value}
    </span>
  );
}

function RaidTable({ text }) {
  const rows = parseRaidTable(text);
  if (rows.length < 2) {
    return (
      <pre style={{
        whiteSpace: 'pre-wrap',
        fontFamily: "'DM Sans', sans-serif",
        fontSize: 14,
        color: '#1C1C1A',
        lineHeight: 1.7,
      }}>
        {text}
      </pre>
    );
  }

  const [headers, ...dataRows] = rows;
  const isPriorityCol = (h) => h && h.toLowerCase().includes('priority');
  const isTypeCol = (h) => h && h.toLowerCase() === 'type';

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ minWidth: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={i} style={{
                padding: '10px 16px',
                textAlign: 'left',
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: '#6B6B67',
                background: '#F7F5F0',
                borderBottom: '1px solid #E8E5DF',
                whiteSpace: 'nowrap',
                fontFamily: "'DM Sans', sans-serif",
              }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {dataRows.map((row, ri) => (
            <tr key={ri} className="tk-raid-row" style={{ background: ri % 2 === 0 ? '#FFFFFF' : '#FAFAF8' }}>
              {headers.map((header, ci) => {
                const cell = row[ci] || '';
                return (
                  <td key={ci} style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid #E8E5DF',
                    verticalAlign: 'top',
                    lineHeight: 1.55,
                    color: '#1C1C1A',
                    fontSize: 14,
                    fontFamily: "'DM Sans', sans-serif",
                  }}>
                    {isPriorityCol(header) ? <PriorityBadge value={cell} /> :
                     isTypeCol(header)     ? <TypeCell value={cell} /> :
                     cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RAGBadge({ status }) {
  const s = status.toLowerCase();
  let bg, color, dot;
  if (s === 'red')         { bg = '#FDECEA'; color = '#9B2335'; dot = '#9B2335'; }
  else if (s === 'amber')  { bg = '#FDF3E3'; color = '#92600A'; dot = '#D97706'; }
  else                     { bg = '#EAF2EE'; color = '#3D6B5A'; dot = '#3D6B5A'; }

  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 7,
      background: bg,
      color,
      padding: '5px 14px',
      borderRadius: 20,
      fontSize: 13,
      fontWeight: 600,
      fontFamily: "'DM Sans', sans-serif",
      letterSpacing: '0.02em',
      flexShrink: 0,
    }}>
      <span style={{
        width: 7,
        height: 7,
        borderRadius: '50%',
        background: dot,
        display: 'inline-block',
        flexShrink: 0,
      }} />
      {s.charAt(0).toUpperCase() + s.slice(1)}
    </span>
  );
}

function FormattedText({ text }) {
  const renderInline = (str) => {
    const parts = str.split(/(\*\*[^*]+\*\*)/);
    return parts.map((part, j) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={j} style={{ fontWeight: 600 }}>{part.slice(2, -2)}</strong>
      ) : (
        <React.Fragment key={j}>{part}</React.Fragment>
      )
    );
  };

  const strip = (s) => s.replace(/\*\*/g, '').trim();

  const SECTION_HEADERS = /^(Accomplishments|Risks and Blockers|Next Steps|Executive Summary|Risk Observations|Memorandum)$/i;
  const MEMO_HEADER_LINE = /^(To|From|Date|Re):/i;
  const SUB_LABEL = /^(Observation|Risk|Recommendation):\s*/i;
  const HR_LINE = /^---+$/;
  const NUMBERED = /^\d+\.\s/;
  const BULLET = /^[-*]\s/;
  const BOLD_ONLY = /^\*\*[^*]+\*\*$/;

  const lines = text.split('\n');
  const elements = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i].trim();
    const s = strip(raw);

    // Empty line
    if (!raw) {
      elements.push(<div key={`sp-${i}`} style={{ height: 10 }} />);
      i++;
      continue;
    }

    // Horizontal rule
    if (HR_LINE.test(s)) {
      elements.push(
        <hr key={`hr-${i}`} style={{ border: 'none', borderTop: '1px solid #E8E5DF', margin: '8px 0' }} />
      );
      i++;
      continue;
    }

    // Overall Status / RAG line
    if (/overall\s+status/i.test(s)) {
      const colorMatch = s.match(/\b(RED|AMBER|GREEN)\b/i);
      if (colorMatch) {
        const after = s
          .replace(/overall\s+status[:\s]*(RED|AMBER|GREEN)/i, '')
          .replace(/^[–—\-\s]+/, '')
          .trim();
        elements.push(
          <div key={`rag-${i}`} style={{ display: 'flex', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
            <RAGBadge status={colorMatch[1]} />
            {after && (
              <span style={{
                color: '#6B6B67',
                fontSize: 14,
                lineHeight: 1.65,
                fontFamily: "'DM Sans', sans-serif",
                paddingTop: 4,
              }}>
                {after}
              </span>
            )}
          </div>
        );
        i++;
        continue;
      }
    }

    // Memo header block (To: From: Date: Re:)
    if (MEMO_HEADER_LINE.test(s)) {
      const blockLines = [];
      while (i < lines.length) {
        const t = lines[i].trim();
        const st = strip(t);
        if (!t || !MEMO_HEADER_LINE.test(st)) break;
        blockLines.push(st);
        i++;
      }
      elements.push(
        <div key={`mh-${i}`} style={{
          border: '1px solid #E8E5DF',
          borderRadius: 6,
          padding: '14px 18px',
          background: '#FAFAF9',
          marginBottom: 4,
        }}>
          {blockLines.map((line, j) => {
            const colon = line.indexOf(':');
            const label = line.substring(0, colon);
            const value = line.substring(colon + 1).trim();
            return (
              <div key={j} style={{ display: 'flex', fontSize: 13, lineHeight: 1.75, fontFamily: "'DM Sans', sans-serif" }}>
                <span style={{ fontWeight: 600, color: '#6B6B67', width: 52, flexShrink: 0 }}>
                  {label}:
                </span>
                <span style={{ color: '#1C1C1A' }}>{value}</span>
              </div>
            );
          })}
        </div>
      );
      continue;
    }

    // Section headers (Accomplishments, Risks and Blockers, etc.)
    if (SECTION_HEADERS.test(s)) {
      elements.push(
        <p key={`sh-${i}`} style={{
          fontFamily: "'Playfair Display', Georgia, serif",
          fontStyle: 'italic',
          fontWeight: 600,
          color: '#3D6B5A',
          fontSize: 15,
          marginTop: 20,
          marginBottom: 2,
          lineHeight: 1.4,
        }}>
          {s}
        </p>
      );
      i++;
      continue;
    }

    // Sub-labels: Observation: / Risk: / Recommendation:
    if (SUB_LABEL.test(s)) {
      const colon = s.indexOf(':');
      const label = s.substring(0, colon);
      const rest = s.substring(colon + 1).trim();
      elements.push(
        <div key={`sl-${i}`} style={{ marginLeft: 20, marginTop: 8 }}>
          <span style={{
            fontFamily: "'Playfair Display', Georgia, serif",
            fontStyle: 'italic',
            fontWeight: 600,
            color: '#3D6B5A',
            fontSize: 14,
          }}>
            {label}:
          </span>
          {rest && (
            <span style={{
              marginLeft: 8,
              color: '#1C1C1A',
              fontSize: 14,
              lineHeight: 1.75,
              fontFamily: "'DM Sans', sans-serif",
            }}>
              {renderInline(rest)}
            </span>
          )}
        </div>
      );
      i++;
      continue;
    }

    // Numbered section headings
    if (NUMBERED.test(s)) {
      elements.push(
        <p key={`nu-${i}`} style={{
          fontFamily: "'DM Sans', sans-serif",
          fontWeight: 600,
          fontSize: 15,
          color: '#1C1C1A',
          marginTop: 18,
          lineHeight: 1.5,
        }}>
          {renderInline(s)}
        </p>
      );
      i++;
      continue;
    }

    // Bullet lines
    if (BULLET.test(s)) {
      elements.push(
        <p key={`bl-${i}`} style={{
          paddingLeft: 18,
          color: '#1C1C1A',
          fontSize: 15,
          lineHeight: 1.75,
          fontFamily: "'DM Sans', sans-serif",
        }}>
          {renderInline(s)}
        </p>
      );
      i++;
      continue;
    }

    // Short bold-only title lines (e.g. **MEMORANDUM**, **STATUS UPDATE: ...**)
    if (BOLD_ONLY.test(raw) && s.length < 80 && !SECTION_HEADERS.test(s)) {
      elements.push(
        <p key={`ti-${i}`} style={{
          fontFamily: "'DM Sans', sans-serif",
          fontWeight: 700,
          fontSize: 13,
          color: '#6B6B67',
          letterSpacing: '0.05em',
          textTransform: 'uppercase',
          lineHeight: 1.4,
        }}>
          {s}
        </p>
      );
      i++;
      continue;
    }

    // Regular paragraph
    elements.push(
      <p key={`p-${i}`} style={{
        color: '#1C1C1A',
        fontSize: 15,
        lineHeight: 1.75,
        fontFamily: "'DM Sans', sans-serif",
      }}>
        {renderInline(raw)}
      </p>
    );
    i++;
  }

  return <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>{elements}</div>;
}

// ---------------------------------------------------------------------------
// PDF generation (functionality preserved, header updated to sage green)
// ---------------------------------------------------------------------------

function generatePDF(result, generatedType, generatedAt, notes) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const today = formatDateLong(generatedAt);
  const typeLabel = getTypeLabel(generatedType);

  const projectTitle = sanitizeForPDF(extractProjectName(notes) || 'Consulting Report');

  doc.setFillColor(61, 107, 90);
  doc.rect(0, 0, pageWidth, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  const titleLines = doc.splitTextToSize(projectTitle, pageWidth - margin * 2 - 6);
  doc.text(titleLines[0], margin, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`${typeLabel}  |  ${today}`, margin, 24);

  doc.setTextColor(26, 26, 26);

  if (generatedType === 'raid') {
    const rows = parseRaidTable(result);
    if (rows.length >= 2) {
      const [headers, ...dataRows] = rows;
      autoTable(doc, {
        head: [headers.map(sanitizeForPDF)],
        body: dataRows.map((row) => row.map(sanitizeForPDF)),
        startY: 40,
        margin: { left: margin, right: margin },
        headStyles: {
          fillColor: [61, 107, 90],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 9,
          halign: 'left',
        },
        bodyStyles: {
          fontSize: 8.5,
          textColor: [26, 26, 26],
          valign: 'top',
        },
        alternateRowStyles: { fillColor: [249, 250, 248] },
        tableLineColor: [232, 229, 223],
        tableLineWidth: 0.2,
        didDrawPage: () => {
          const pageNum = doc.internal.getCurrentPageInfo().pageNumber;
          const total = doc.internal.getNumberOfPages();
          doc.setFontSize(8);
          doc.setTextColor(160, 160, 160);
          doc.text(`Page ${pageNum} of ${total}`, pageWidth / 2, pageHeight - 8, { align: 'center' });
        },
      });
    }
  } else {
    let y = 42;
    const maxWidth = pageWidth - margin * 2;
    const lineHeight = 6;

    const addPageIfNeeded = () => {
      if (y > pageHeight - 20) { doc.addPage(); y = 20; }
    };

    const SECTION_RE = /^(RAG Status|Accomplishments|Risks and Blockers|Next Steps|To:|From:|Date:|Re:|Executive Summary|EXECUTIVE SUMMARY|STATUS SUMMARY|Memorandum|MEMORANDUM|RISK OBSERVATIONS)/i;
    const SUBLABEL_RE = /^(Observation:|Risk:|Recommendation:)/i;
    const NUMBERED_RE = /^\d+\./;

    for (const line of result.split('\n')) {
      addPageIfNeeded();
      const trimmed = line.trim();
      if (!trimmed) { y += 3; continue; }
      const clean = sanitizeForPDF(trimmed.replace(/\*\*/g, ''));

      if (SECTION_RE.test(clean)) {
        y += 3;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        for (const wl of doc.splitTextToSize(clean, maxWidth)) {
          addPageIfNeeded();
          doc.text(wl, margin, y);
          y += lineHeight + 1;
        }
        continue;
      }
      if (NUMBERED_RE.test(clean)) {
        y += 2;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        for (const wl of doc.splitTextToSize(clean, maxWidth)) {
          addPageIfNeeded();
          doc.text(wl, margin, y);
          y += lineHeight;
        }
        continue;
      }
      if (SUBLABEL_RE.test(clean)) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        for (const wl of doc.splitTextToSize(clean, maxWidth - 8)) {
          addPageIfNeeded();
          doc.text(wl, margin + 8, y);
          y += lineHeight;
        }
        continue;
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      for (const wl of doc.splitTextToSize(clean, maxWidth)) {
        addPageIfNeeded();
        doc.text(wl, margin, y);
        y += lineHeight;
      }
    }

    const pageCount = doc.internal.getNumberOfPages();
    for (let p = 1; p <= pageCount; p++) {
      doc.setPage(p);
      doc.setFontSize(8);
      doc.setTextColor(160, 160, 160);
      doc.text(`Page ${p} of ${pageCount}`, pageWidth / 2, pageHeight - 8, { align: 'center' });
    }
  }

  const filename = `${typeLabel.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}.pdf`;
  doc.save(filename);
}

// ---------------------------------------------------------------------------
// Main App
// ---------------------------------------------------------------------------

export default function App() {
  const [notes, setNotes]               = useState('');
  const [outputType, setOutputType]     = useState('raid');
  const [result, setResult]             = useState(null);
  const [loading, setLoading]           = useState(false);
  const [error, setError]               = useState(null);
  const [copied, setCopied]             = useState(false);
  const [generatedAt, setGeneratedAt]   = useState(null);
  const [generatedType, setGeneratedType] = useState(null);

  const handleGenerate = async () => {
    if (!notes.trim()) {
      setError('Please enter some meeting notes before generating.');
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch('http://localhost:3001/api/transform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes, outputType }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Request failed');
      setResult(data.result);
      setGeneratedAt(new Date());
      setGeneratedType(outputType);
    } catch (err) {
      setError(err.message || 'Something went wrong. Make sure the backend is running on port 3001.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result);
    } catch {
      const el = document.createElement('textarea');
      el.value = result;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F7F5F0', display: 'flex', flexDirection: 'column' }}>

      {/* ── Header ── */}
      <header style={{ background: '#F7F5F0', paddingTop: 52, paddingBottom: 24 }}>
        <div style={{ maxWidth: 820, margin: '0 auto', padding: '0 24px' }}>
          <h1 style={{
            fontFamily: "'Playfair Display', Georgia, serif",
            fontSize: 32,
            fontWeight: 700,
            color: '#1C1C1A',
            margin: 0,
            lineHeight: 1.2,
            letterSpacing: '-0.01em',
          }}>
            Consulting Toolkit
          </h1>
          <p style={{
            fontFamily: "'DM Sans', sans-serif",
            fontSize: 14,
            color: '#6B6B67',
            marginTop: 6,
            marginBottom: 0,
            letterSpacing: '0.01em',
          }}>
            Transform meeting notes into client-ready deliverables
          </p>
        </div>
        <div style={{
          maxWidth: 820,
          margin: '24px auto 0',
          padding: '0 24px',
        }}>
          <div style={{ borderTop: '1px solid #E8E5DF' }} />
        </div>
      </header>

      {/* ── Main ── */}
      <main style={{ flex: 1, maxWidth: 820, margin: '0 auto', width: '100%', padding: '0 24px', paddingBottom: 64 }}>

        {/* Notes input */}
        <section style={{ marginTop: 36 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
            <span style={{
              fontFamily: "'DM Sans', sans-serif",
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#6B6B67',
            }}>
              Meeting Notes
            </span>
            <button className="tk-load-btn" onClick={() => setNotes(SAMPLE_NOTES)}>
              Load sample notes →
            </button>
          </div>
          <textarea
            className="tk-textarea"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={10}
            placeholder="Paste your raw meeting notes here — include any discussion points, decisions made, action items, risks raised, and attendee names where possible."
            style={{
              width: '100%',
              border: '1px solid #E8E5DF',
              borderRadius: 8,
              padding: '14px 16px',
              fontSize: 14,
              fontFamily: "'DM Sans', sans-serif",
              color: '#1C1C1A',
              background: '#FFFFFF',
              resize: 'vertical',
              lineHeight: 1.7,
              boxSizing: 'border-box',
              transition: 'border-color 0.15s ease',
            }}
          />
          <p style={{
            fontFamily: "'DM Sans', sans-serif",
            fontSize: 12,
            color: '#6B6B67',
            marginTop: 6,
            textAlign: 'right',
            letterSpacing: '0.01em',
          }}>
            {notes.length.toLocaleString()} characters
          </p>
        </section>

        {/* Deliverable type tabs */}
        <section style={{ marginTop: 32 }}>
          <div style={{
            fontFamily: "'DM Sans', sans-serif",
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: '#6B6B67',
            marginBottom: 4,
          }}>
            Deliverable Type
          </div>
          <div style={{ display: 'flex', borderBottom: '1px solid #E8E5DF', overflowX: 'auto' }}>
            {OUTPUT_TYPES.map((type) => (
              <button
                key={type.id}
                className={`tk-tab ${outputType === type.id ? 'tk-tab-active' : 'tk-tab-inactive'}`}
                onClick={() => setOutputType(type.id)}
              >
                {type.label}
              </button>
            ))}
          </div>
        </section>

        {/* Generate button */}
        <section style={{ marginTop: 32 }}>
          <button
            className="tk-btn-generate"
            onClick={handleGenerate}
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="tk-spinner" />
                Generating...
              </>
            ) : (
              'Generate Deliverable'
            )}
          </button>

          {error && (
            <div style={{
              marginTop: 14,
              padding: '12px 16px',
              background: '#FDECEA',
              border: '1px solid #F5C6C6',
              borderRadius: 8,
              fontFamily: "'DM Sans', sans-serif",
              fontSize: 14,
              color: '#9B2335',
              lineHeight: 1.55,
            }}>
              {error}
            </div>
          )}
        </section>

        {/* Output panel */}
        {result && (
          <section className="tk-fade-up" style={{
            marginTop: 40,
            background: '#FFFFFF',
            borderRadius: 10,
            boxShadow: '0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)',
            overflow: 'hidden',
          }}>
            {/* Panel header */}
            <div style={{ padding: '20px 32px 16px' }}>
              <div style={{
                fontFamily: "'DM Sans', sans-serif",
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: '#6B6B67',
              }}>
                {getTypeLabel(generatedType)}
                <span style={{ margin: '0 8px', opacity: 0.5 }}>·</span>
                Generated {formatTimestamp(generatedAt)}
              </div>
            </div>
            <div style={{ borderTop: '1px solid #E8E5DF' }} />

            {/* Panel body */}
            <div style={{ padding: '28px 32px' }}>
              {generatedType === 'raid' ? (
                <RaidTable text={result} />
              ) : (
                <FormattedText text={result} />
              )}
            </div>

            {/* Action buttons */}
            <div style={{ borderTop: '1px solid #E8E5DF', padding: '16px 32px' }}>
              <div className="tk-action-row" style={{ display: 'flex', gap: 10 }}>
                <button
                  className={`tk-btn-outline ${copied ? 'tk-btn-outline-success' : ''}`}
                  onClick={handleCopy}
                >
                  {copied ? 'Copied ✓' : 'Copy to Clipboard'}
                </button>
                <button
                  className="tk-btn-filled"
                  onClick={() => generatePDF(result, generatedType, generatedAt, notes)}
                >
                  Download as PDF
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* ── Footer ── */}
      <footer style={{
        borderTop: '1px solid #E8E5DF',
        marginTop: 'auto',
        padding: '24px',
        textAlign: 'center',
        fontFamily: "'DM Sans', sans-serif",
        fontSize: 12,
        color: '#6B6B67',
        letterSpacing: '0.02em',
      }}>
        Consulting Toolkit · Built by Sophia Li with React and Claude
      </footer>
    </div>
  );
}
