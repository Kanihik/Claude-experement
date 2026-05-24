/**
 * Orchestrates classification and Gmail actions per message.
 */
const LABEL_CACHE = {};

const EmailHandler = {
  async getLabelId(name) {
    if (LABEL_CACHE[name]) return LABEL_CACHE[name];
    const id = await GmailApi.ensureLabel(name);
    LABEL_CACHE[name] = id;
    return id;
  },

  classify(email, config) {
    const spamScore = SpamDetector.score(email);
    const isSpam = spamScore >= (config.spamThreshold ?? 0.65);
    const importanceScore = ImportanceScoring.score(email);
    const importance = ImportanceScoring.level(email, config.importanceThreshold ?? 0.55);
    const deadline = config.checkDeadlines ? DeadlineExtractor.extract(email, email.date) : null;
    const isInformal = FormalityDetector.isInformal(email);

    return {
      spamScore,
      isSpam,
      importanceScore,
      importance,
      deadline,
      deadlineUrgency: deadline ? DeadlineExtractor.urgency(deadline) : 'none',
      isInformal,
      isFormal: !isInformal
    };
  },

  async processMessage(message, config) {
    const email = GmailApi.parseMessage(message);

    if (await Storage.isProcessed(email.id)) {
      return { skipped: true, email };
    }

    const result = this.classify(email, config);
    const actions = [];

    try {
      if (result.isSpam && config.autoDeleteSpam) {
        await GmailApi.trashMessage(email.id);
        await Storage.incrementStat('spamDeleted');
        actions.push('trashed_spam');
      } else {
        if (config.moveInformal && result.isInformal) {
          const labelId = await this.getLabelId('Funnel/Informal');
          await GmailApi.modifyMessage(email.id, [labelId], []);
          await Storage.incrementStat('informalMoved');
          actions.push('labeled_informal');
        }

        if (config.starImportant && result.importance === 'high' && result.isFormal) {
          await GmailApi.modifyMessage(email.id, ['STARRED'], []);
          const importantId = await this.getLabelId('Funnel/Important');
          await GmailApi.modifyMessage(email.id, [importantId], []);
          await Storage.incrementStat('starredCount');
          actions.push('starred_important');
        }

        if (config.checkDeadlines && result.deadline) {
          const labelName = DeadlineExtractor.labelForDeadline(result.deadline);
          if (labelName) {
            const labelId = await this.getLabelId(labelName);
            await GmailApi.modifyMessage(email.id, [labelId], []);
            await Storage.incrementStat('deadlinesFound');
            actions.push(`deadline_${result.deadlineUrgency}`);
          }
        }
      }

      await Storage.markProcessed(email.id);
      return { email, result, actions };
    } catch (err) {
      console.error('EmailHandler.processMessage', email.id, err);
      return { email, result, actions, error: err.message };
    }
  },

  async processInbox(config) {
    if (!config.enabled) return { processed: 0, results: [] };

    const ids = await GmailApi.listMessageIds('in:inbox newer_than:7d', config.maxThreads || 50);
    const results = [];

    for (const { id } of ids) {
      const message = await GmailApi.getMessage(id);
      const outcome = await this.processMessage(message, config);
      if (!outcome.skipped) results.push(outcome);
    }

    return { processed: results.length, results };
  }
};
