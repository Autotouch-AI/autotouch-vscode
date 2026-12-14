'use strict';

const DEFAULT_BASE_URL = 'https://app.autotouch.ai/api';
const MCP_SERVER_URL = 'https://app.autotouch.ai/api/connected-apps/mcp';
const DOCS_URL = 'https://www.autotouch.ai/docs/api/connect-chatgpt-claude';

class AutotouchApiError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.name = 'AutotouchApiError';
    this.status = status;
    this.payload = payload;
  }
}

function normalizeBaseUrl(baseUrl) {
  const raw = typeof baseUrl === 'string' && baseUrl.trim() ? baseUrl.trim() : DEFAULT_BASE_URL;
  return raw.replace(/\/+$/, '');
}

function extractErrorMessage(status, data) {
  let message = `Request failed with status ${status}`;
  if (data && typeof data === 'object') {
    if (Array.isArray(data.detail) && data.detail.length > 0 && data.detail[0] && data.detail[0].msg) {
      message = data.detail
        .map((item) => (item && item.msg ? item.msg : String(item)))
        .join('; ');
    } else if (typeof data.detail === 'string' && data.detail.trim()) {
      message = data.detail.trim();
    } else if (typeof data.message === 'string' && data.message.trim()) {
      message = data.message.trim();
    }
  }
  return message;
}

function createClient({ apiKey, baseUrl = DEFAULT_BASE_URL, fetchImpl = globalThis.fetch } = {}) {
  const key = typeof apiKey === 'string' ? apiKey.trim() : '';
  if (!key) {
    throw new AutotouchApiError('Autotouch Developer API Key is required.', 401, null);
  }
  if (typeof fetchImpl !== 'function') {
    throw new Error('A Fetch API implementation is required.');
  }

  const origin = normalizeBaseUrl(baseUrl);

  async function request(path, { method = 'GET', body } = {}) {
    const headers = {
      Authorization: `Bearer ${key}`,
      Accept: 'application/json',
    };
    const init = { method, headers };

    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }

    const response = await fetchImpl(`${origin}${path}`, init);
    const contentType =
      response.headers && typeof response.headers.get === 'function'
        ? response.headers.get('content-type') || ''
        : '';

    let data = null;
    if (contentType.includes('application/json')) {
      try {
        data = await response.json();
      } catch {
        data = null;
      }
    } else if (typeof response.text === 'function') {
      const text = await response.text();
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = { message: text };
        }
      }
    }

    if (!response.ok) {
      throw new AutotouchApiError(extractErrorMessage(response.status, data), response.status, data);
    }

    return data;
  }

  return {
    async authCheck() {
      return request('/auth/check', { method: 'GET' });
    },

    async queryLeads({ search, limit = 25 } = {}) {
      const body = {
        pagination: { limit },
      };
      if (typeof search === 'string' && search.trim()) {
        body.search = search.trim();
      }
      const data = await request('/leads/query', { method: 'POST', body });
      const leads = Array.isArray(data && data.leads) ? data.leads : [];
      return { leads, raw: data };
    },

    async queryCompanies({ search, limit = 25, qualifiedOnly = false } = {}) {
      const body = {
        qualified_only: Boolean(qualifiedOnly),
        limit,
      };
      if (typeof search === 'string' && search.trim()) {
        body.search = search.trim();
      }
      const data = await request('/companies/query', { method: 'POST', body });
      const companies = Array.isArray(data && data.companies) ? data.companies : [];
      return { companies, raw: data };
    },
  };
}

function formatMcpConfig(url = MCP_SERVER_URL) {
  return JSON.stringify(
    {
      servers: {
        autotouch: {
          type: 'http',
          url,
        },
      },
    },
    null,
    2
  );
}

function formatLeadQuickPickItem(lead) {
  const fullName = [lead && lead.first_name, lead && lead.last_name]
    .filter(Boolean)
    .join(' ')
    .trim();
  const label = fullName || (lead && lead.email) || (lead && lead.id) || 'Unnamed Lead';
  const descriptionParts = [lead && lead.title, lead && (lead.company_name || lead.company_domain)]
    .filter(Boolean);
  const detailParts = [lead && lead.email, lead && lead.lead_status].filter(Boolean);

  return {
    label,
    description: descriptionParts.join(' · '),
    detail: detailParts.join(' · '),
    record: lead,
  };
}

function formatCompanyQuickPickItem(company) {
  const label = (company && company.name) || (company && company.domain) || (company && company.id) || 'Unnamed Company';
  const descriptionParts = [company && company.domain, company && company.industry].filter(Boolean);
  const location = [company && company.city, company && company.state, company && company.country]
    .filter(Boolean)
    .join(', ');
  const detailParts = [location, company && company.company_size].filter(Boolean);

  return {
    label,
    description: descriptionParts.join(' · '),
    detail: detailParts.join(' · '),
    record: company,
  };
}

module.exports = {
  DEFAULT_BASE_URL,
  MCP_SERVER_URL,
  DOCS_URL,
  AutotouchApiError,
  normalizeBaseUrl,
  extractErrorMessage,
  createClient,
  formatMcpConfig,
  formatLeadQuickPickItem,
  formatCompanyQuickPickItem,
};
