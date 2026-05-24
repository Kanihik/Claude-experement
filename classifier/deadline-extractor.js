/**
 * Extract deadlines from email text using patterns and relative dates.
 */
const DeadlineExtractor = {
  patterns: [
    /deadline[:\s]+([^\n.,;]+)/i,
    /due\s+(?:on|by)?[:\s]+([^\n.,;]+)/i,
    /due\s+date[:\s]+([^\n.,;]+)/i,
    /submit\s+by[:\s]+([^\n.,;]+)/i,
    /must\s+(?:be\s+)?(?:submitted|sent|completed)\s+by[:\s]+([^\n.,;]+)/i,
    /no\s+later\s+than[:\s]+([^\n.,;]+)/i,
    /before[:\s]+([^\n.,;]+)/i,
    /by\s+(?:end\s+of\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)[^\n.,;]*/i,
    /by\s+(\d{1,2}[\/\-\.]\d{1,2}(?:[\/\-\.]\d{2,4})?)/i,
    /by\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,?\s*\d{4})?)/i,
    /(\d{1,2}[\/\-\.]\d{1,2}(?:[\/\-\.]\d{2,4})?)/
  ],

  relativePatterns: [
    { re: /within\s+(\d+)\s+days?/i, addDays: (n) => n },
    { re: /in\s+(\d+)\s+days?/i, addDays: (n) => n },
    { re: /next\s+week/i, addDays: () => 7 },
    { re: /end\s+of\s+week/i, addDays: () => this.daysUntilFriday() },
    { re: /tomorrow/i, addDays: () => 1 },
    { re: /today/i, addDays: () => 0 },
    { re: /eod|end\s+of\s+day/i, addDays: () => 0 },
    { re: /eow|end\s+of\s+week/i, addDays: () => this.daysUntilFriday() }
  ],

  daysUntilFriday() {
    const d = new Date().getDay();
    return d <= 5 ? 5 - d : 6;
  },

  parseDateString(str, referenceDate = new Date()) {
    if (!str || typeof str !== 'string') return null;
    const cleaned = str.trim().replace(/\.$/, '');

    const iso = Date.parse(cleaned);
    if (!Number.isNaN(iso)) {
      const d = new Date(iso);
      if (d.getFullYear() >= referenceDate.getFullYear() - 1) return d;
    }

    const slash = cleaned.match(/^(\d{1,2})[\/\-\.](\d{1,2})(?:[\/\-\.](\d{2,4}))?$/);
    if (slash) {
      let year = slash[3] ? parseInt(slash[3], 10) : referenceDate.getFullYear();
      if (year < 100) year += 2000;
      const month = parseInt(slash[1], 10) - 1;
      const day = parseInt(slash[2], 10);
      const d = new Date(year, month, day, 23, 59, 59);
      if (!Number.isNaN(d.getTime())) return d;
    }

    const monthName = cleaned.match(
      /(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:,?\s*(\d{4}))?/i
    );
    if (monthName) {
      const d = new Date(`${monthName[1]} ${monthName[2]}, ${monthName[3] || referenceDate.getFullYear()}`);
      if (!Number.isNaN(d.getTime())) return d;
    }

    return null;
  },

  extract(email, referenceDate = new Date()) {
    const text = `${email.subject || ''}\n${email.text || ''}`;
    let best = null;

    for (const pattern of this.patterns) {
      const match = text.match(pattern);
      if (!match) continue;
      const candidate = match[1] || match[0];
      const parsed = this.parseDateString(candidate, referenceDate);
      if (parsed && (!best || parsed < best)) {
        best = parsed;
      }
    }

    for (const { re, addDays } of this.relativePatterns) {
      const match = text.match(re);
      if (!match) continue;
      const days = typeof addDays === 'function' ? addDays(match[1] ? parseInt(match[1], 10) : 0) : addDays;
      const d = new Date(referenceDate);
      d.setDate(d.getDate() + days);
      d.setHours(23, 59, 59, 0);
      if (!best || d < best) best = d;
    }

    return best;
  },

  sortKey(deadline) {
    if (!deadline) return '9999-12-31';
    return deadline.toISOString().slice(0, 10);
  },

  urgency(deadline, now = new Date()) {
    if (!deadline) return 'none';
    const ms = deadline.getTime() - now.getTime();
    const days = ms / (1000 * 60 * 60 * 24);
    if (days < 0) return 'overdue';
    if (days <= 1) return 'urgent';
    if (days <= 3) return 'soon';
    if (days <= 7) return 'this-week';
    return 'later';
  },

  labelForDeadline(deadline) {
    if (!deadline) return null;
    const urgency = this.urgency(deadline);
    const dateStr = deadline.toISOString().slice(0, 10);
    if (urgency === 'overdue') return 'Funnel/Overdue';
    if (urgency === 'urgent') return 'Funnel/Urgent';
    return `Funnel/Deadline-${dateStr}`;
  }
};
