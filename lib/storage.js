/**
 * Chrome storage helpers for Email Funnel Pro.
 */
const Storage = {
  async get(key, defaultValue = null) {
    return new Promise((resolve) => {
      chrome.storage.local.get(key, (result) => {
        if (chrome.runtime.lastError) {
          resolve(defaultValue);
          return;
        }
        if (typeof key === 'string') {
          resolve(result[key] !== undefined ? result[key] : defaultValue);
        } else {
          resolve(result);
        }
      });
    });
  },

  async set(data) {
    return new Promise((resolve) => {
      chrome.storage.local.set(data, () => resolve());
    });
  },

  async getConfig() {
    const defaults = {
      enabled: true,
      autoDeleteSpam: true,
      checkDeadlines: true,
      moveInformal: true,
      starImportant: true,
      maxThreads: 50,
      pollIntervalMinutes: 2,
      spamThreshold: 0.65,
      importanceThreshold: 0.55
    };
    const saved = await this.get('config', {});
    return { ...defaults, ...saved };
  },

  async getStats() {
    const defaults = {
      spamDeleted: 0,
      deadlinesFound: 0,
      starredCount: 0,
      informalMoved: 0,
      lastRun: null
    };
    const saved = await this.get('stats', {});
    return { ...defaults, ...saved };
  },

  async incrementStat(key, amount = 1) {
    const stats = await this.getStats();
    stats[key] = (stats[key] || 0) + amount;
    await this.set({ stats });
    return stats;
  },

  async isProcessed(messageId) {
    const processed = await this.get('processedIds', {});
    return Boolean(processed[messageId]);
  },

  async markProcessed(messageId) {
    const processed = await this.get('processedIds', {});
    processed[messageId] = Date.now();
    const keys = Object.keys(processed);
    if (keys.length > 5000) {
      const sorted = keys.sort((a, b) => processed[a] - processed[b]);
      sorted.slice(0, 1000).forEach((k) => delete processed[k]);
    }
    await this.set({ processedIds: processed });
  }
};
