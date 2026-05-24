/**
 * Gmail REST API wrapper using chrome.identity OAuth token.
 */
const GMAIL_BASE = 'https://www.googleapis.com/gmail/v1/users/me';

const GmailApi = {
  async getToken(interactive = false) {
    return new Promise((resolve, reject) => {
      chrome.identity.getAuthToken({ interactive }, (token) => {
        if (chrome.runtime.lastError || !token) {
          reject(new Error(chrome.runtime.lastError?.message || 'No auth token'));
          return;
        }
        resolve(token);
      });
    });
  },

  async request(path, options = {}, interactive = false) {
    const token = await this.getToken(interactive);
    const url = path.startsWith('http') ? path : `${GMAIL_BASE}${path}`;
    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });

    if (response.status === 401) {
      await this.revokeToken(token);
      const retryToken = await this.getToken(true);
      const retry = await fetch(url, {
        ...options,
        headers: {
          Authorization: `Bearer ${retryToken}`,
          'Content-Type': 'application/json',
          ...(options.headers || {})
        }
      });
      if (!retry.ok) {
        const err = await retry.text();
        throw new Error(`Gmail API ${retry.status}: ${err}`);
      }
      return retry.status === 204 ? null : retry.json();
    }

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Gmail API ${response.status}: ${err}`);
    }
    return response.status === 204 ? null : response.json();
  },

  revokeToken(token) {
    return new Promise((resolve) => {
      chrome.identity.removeCachedAuthToken({ token }, () => resolve());
    });
  },

  async listMessageIds(query = 'in:inbox is:unread', maxResults = 50) {
    const params = new URLSearchParams({ maxResults: String(maxResults), q: query });
    const data = await this.request(`/messages?${params}`);
    return data?.messages || [];
  },

  async getMessage(messageId, format = 'full') {
    return this.request(`/messages/${messageId}?format=${format}`);
  },

  async getThread(threadId) {
    return this.request(`/threads/${threadId}?format=full`);
  },

  async modifyMessage(messageId, addLabelIds = [], removeLabelIds = []) {
    return this.request(`/messages/${messageId}/modify`, {
      method: 'POST',
      body: JSON.stringify({ addLabelIds, removeLabelIds })
    });
  },

  async modifyThread(threadId, addLabelIds = [], removeLabelIds = []) {
    return this.request(`/threads/${threadId}/modify`, {
      method: 'POST',
      body: JSON.stringify({ addLabelIds, removeLabelIds })
    });
  },

  async trashMessage(messageId) {
    return this.request(`/messages/${messageId}/trash`, { method: 'POST' });
  },

  async listLabels() {
    const data = await this.request('/labels');
    return data?.labels || [];
  },

  async createLabel(name, options = {}) {
    const body = {
      name,
      labelListVisibility: options.labelListVisibility || 'labelShow',
      messageListVisibility: options.messageListVisibility || 'show'
    };
    return this.request('/labels', { method: 'POST', body: JSON.stringify(body) });
  },

  async ensureLabel(name) {
    const labels = await this.listLabels();
    const existing = labels.find((l) => l.name === name);
    if (existing) return existing.id;
    const created = await this.createLabel(name);
    return created.id;
  },

  decodeBase64Url(data) {
    if (!data) return '';
    const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
    try {
      return decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
    } catch {
      try {
        return atob(base64);
      } catch {
        return '';
      }
    }
  },

  getHeader(message, name) {
    const headers = message.payload?.headers || [];
    const h = headers.find((x) => x.name.toLowerCase() === name.toLowerCase());
    return h?.value || '';
  },

  extractBody(payload) {
    if (!payload) return '';
    if (payload.body?.data) {
      return this.decodeBase64Url(payload.body.data);
    }
    if (payload.parts?.length) {
      for (const part of payload.parts) {
        const mime = (part.mimeType || '').toLowerCase();
        if (mime === 'text/plain' && part.body?.data) {
          return this.decodeBase64Url(part.body.data);
        }
      }
      for (const part of payload.parts) {
        const nested = this.extractBody(part);
        if (nested) return nested;
      }
    }
    return '';
  },

  parseMessage(message) {
    const subject = this.getHeader(message, 'Subject');
    const from = this.getHeader(message, 'From');
    const date = this.getHeader(message, 'Date');
    const body = this.extractBody(message.payload);
    const snippet = message.snippet || '';
    const text = `${subject}\n${snippet}\n${body}`.trim();

    return {
      id: message.id,
      threadId: message.threadId,
      subject,
      from,
      date: date ? new Date(date) : new Date(parseInt(message.internalDate, 10)),
      body,
      snippet,
      text,
      labelIds: message.labelIds || []
    };
  }
};
