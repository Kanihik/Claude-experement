/**
 * Heuristic spam scoring (0–1). Higher = more likely spam.
 */
const SpamDetector = {
  spamPhrases: [
    'congratulations you won',
    'claim your prize',
    'nigerian prince',
    'wire transfer',
    'bitcoin investment',
    'click here now',
    'limited time offer',
    'act now',
    'free money',
    'verify your account immediately',
    'suspended account',
    'password expired',
    'lottery winner',
    'inheritance',
    'viagra',
    'cialis',
    'weight loss miracle',
    'work from home earn',
    'million dollars',
    'dear beneficiary',
    'unsubscribe to stop',
    'no obligation',
    'risk free',
    '100% free',
    'dear customer',
    'dear user',
    'account will be closed'
  ],

  suspiciousDomains: [
    'tempmail',
    'guerrillamail',
    'mailinator',
    'yopmail',
    '10minutemail'
  ],

  score(email) {
    const text = (email.text || '').toLowerCase();
    const from = (email.from || '').toLowerCase();
    const subject = (email.subject || '').toLowerCase();
    let score = 0;

    for (const phrase of this.spamPhrases) {
      if (text.includes(phrase) || subject.includes(phrase)) {
        score += 0.15;
      }
    }

    for (const domain of this.suspiciousDomains) {
      if (from.includes(domain)) score += 0.35;
    }

    if (subject.match(/\$\d+|€\d+|£\d+/)) score += 0.1;
    if ((subject.match(/!/g) || []).length >= 3) score += 0.12;
    if (subject === subject.toUpperCase() && subject.length > 10) score += 0.1;
    if (text.includes('http') && (text.match(/https?:\/\//g) || []).length > 5) score += 0.15;

    const hasUnsubscribe = text.includes('unsubscribe');
    const hasMarketing = text.includes('promotional') || text.includes('newsletter');
    if (hasUnsubscribe && hasMarketing) score += 0.08;

    if (from.includes('noreply') && subject.includes('re:') === false) {
      score += 0.05;
    }

    return Math.min(1, score);
  },

  isSpam(email, threshold = 0.65) {
    return this.score(email) >= threshold;
  }
};
