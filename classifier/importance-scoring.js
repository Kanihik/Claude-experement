/**
 * Score email importance (0–1) and map to low / medium / high.
 */
const ImportanceScoring = {
  highSignals: [
    'urgent',
    'asap',
    'important',
    'action required',
    'time sensitive',
    'deadline',
    'ceo',
    'director',
    'legal',
    'contract',
    'invoice',
    'payment due',
    'interview',
    'offer letter',
    'security alert',
    'password reset',
    'account suspended',
    'meeting tomorrow',
    'please review',
    'approval needed',
    'final notice'
  ],

  mediumSignals: [
    'follow up',
    'reminder',
    'schedule',
    'project',
    'update',
    'report',
    'question',
    'request',
    'confirm',
    're:',
    'fw:'
  ],

  lowSignals: [
    'newsletter',
    'digest',
    'unsubscribe',
    'promotion',
    'sale',
    'discount',
    'no-reply',
    'noreply',
    'marketing',
    'social media',
    'notification@',
    'updates@'
  ],

  score(email) {
    const text = (email.text || '').toLowerCase();
    const subject = (email.subject || '').toLowerCase();
    const from = (email.from || '').toLowerCase();
    let score = 0.35;

    for (const s of this.highSignals) {
      if (subject.includes(s) || text.includes(s)) score += 0.12;
    }
    for (const s of this.mediumSignals) {
      if (subject.includes(s) || text.includes(s)) score += 0.05;
    }
    for (const s of this.lowSignals) {
      if (subject.includes(s) || text.includes(s) || from.includes(s)) score -= 0.1;
    }

    if (subject.startsWith('re:') && !from.includes('noreply')) score += 0.08;
    if (email.labelIds?.includes('STARRED')) score += 0.2;
    if (email.labelIds?.includes('IMPORTANT')) score += 0.15;

    const personalDomains = ['@gmail.', '@outlook.', '@yahoo.', '@icloud.', '@hotmail.'];
    const isPersonal = personalDomains.some((d) => from.includes(d));
    if (isPersonal && !from.includes('noreply')) score += 0.05;

    return Math.max(0, Math.min(1, score));
  },

  level(email, threshold = 0.55) {
    const s = this.score(email);
    if (s >= threshold + 0.2) return 'high';
    if (s >= threshold) return 'medium';
    return 'low';
  },

  isImportant(email, threshold = 0.55) {
    return this.level(email, threshold) === 'high';
  }
};
