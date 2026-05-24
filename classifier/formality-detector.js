/**
 * Detect informal vs formal tone. Returns true when informal.
 */
const FormalityDetector = {
  informalMarkers: [
    'hey',
    'hi there',
    'yo ',
    'lol',
    'lmao',
    'btw',
    'gonna',
    'wanna',
    'kinda',
    'sorta',
    'thanks!',
    'thx',
    'cheers',
    'catch up',
    'hang out',
    'weekend plans',
    'no worries',
    'sounds good',
    'cool',
    'awesome',
    'dude',
    'buddy',
    'mate',
    '😀',
    '😊',
    '👍',
    '!!'
  ],

  formalMarkers: [
    'dear sir',
    'dear madam',
    'dear mr',
    'dear ms',
    'dear dr',
    'to whom it may concern',
    'sincerely',
    'yours faithfully',
    'yours sincerely',
    'best regards',
    'kind regards',
    'respectfully',
    'please find attached',
    'pursuant to',
    'hereby',
    'enclosed',
    'regarding your inquiry',
    'dear team',
    'dear colleagues'
  ],

  isInformal(email) {
    const text = (email.text || '').toLowerCase();
    const subject = (email.subject || '').toLowerCase();
    const combined = `${subject} ${text}`;

    let informal = 0;
    let formal = 0;

    for (const m of this.informalMarkers) {
      if (combined.includes(m)) informal += 1;
    }
    for (const m of this.formalMarkers) {
      if (combined.includes(m)) formal += 1;
    }

    const exclamations = (combined.match(/!/g) || []).length;
    if (exclamations >= 3) informal += 1;

    const hasGreeting = /^(hi|hey|hello)\s+[a-z]/im.test(text.slice(0, 200));
    const hasDear = /^dear\s+/im.test(text.slice(0, 300));

    if (hasGreeting && !hasDear) informal += 1;
    if (hasDear) formal += 2;

    if (formal >= 2 && informal === 0) return false;
    if (informal > formal) return true;
    if (informal === formal && informal > 0) return true;

    const from = (email.from || '').toLowerCase();
    const workHints = ['@company.', 'hr@', 'legal@', 'billing@', 'support@', 'admin@'];
    if (workHints.some((h) => from.includes(h.replace('company.', '')))) {
      return informal > formal + 1;
    }

    return informal > 0 && formal === 0;
  },

  isFormal(email) {
    return !this.isInformal(email);
  }
};
