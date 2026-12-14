'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DEFAULT_BASE_URL,
  MCP_SERVER_URL,
  AutotouchApiError,
  normalizeBaseUrl,
  extractErrorMessage,
  createClient,
  formatMcpConfig,
  formatLeadQuickPickItem,
  formatCompanyQuickPickItem,
} = require('../src/client');

function mockResponse({ status = 200, body = {}, contentType = 'application/json' } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get(name) {
        return name.toLowerCase() === 'content-type' ? contentType : null;
      },
    },
    async json() {
      return body;
    },
    async text() {
      return typeof body === 'string' ? body : JSON.stringify(body);
    },
  };
}

test('normalizeBaseUrl strips trailing slashes and falls back to default', () => {
  assert.equal(normalizeBaseUrl(), DEFAULT_BASE_URL);
  assert.equal(normalizeBaseUrl('  '), DEFAULT_BASE_URL);
  assert.equal(normalizeBaseUrl('https://app.autotouch.ai/api///'), 'https://app.autotouch.ai/api');
});

test('createClient rejects missing API key', () => {
  assert.throws(
    () => createClient({ apiKey: '   ', fetchImpl: async () => mockResponse() }),
    (err) => err instanceof AutotouchApiError && err.status === 401
  );
});

test('authCheck calls GET /auth/check with Bearer header', async () => {
  const calls = [];
  const client = createClient({
    apiKey: 'test-key-123',
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return mockResponse({ status: 200, body: { authenticated: true, email: 'rep@acme.com' } });
    },
  });

  const result = await client.authCheck();
  assert.deepEqual(result, { authenticated: true, email: 'rep@acme.com' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://app.autotouch.ai/api/auth/check');
  assert.equal(calls[0].init.method, 'GET');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer test-key-123');
});

test('queryLeads sends POST /leads/query with pagination and optional search', async () => {
  const calls = [];
  const sampleLead = { id: 'lead_1', first_name: 'Alex', last_name: 'Rivera', email: 'alex@acme.com' };
  const client = createClient({
    apiKey: 'test-key-123',
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return mockResponse({ status: 200, body: { leads: [sampleLead] } });
    },
  });

  const res = await client.queryLeads({ search: '  acme.com  ', limit: 10 });
  assert.equal(res.leads.length, 1);
  assert.equal(res.leads[0].id, 'lead_1');
  assert.equal(calls[0].url, 'https://app.autotouch.ai/api/leads/query');
  assert.equal(calls[0].init.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].init.body), {
    pagination: { limit: 10 },
    search: 'acme.com',
  });
});

test('queryCompanies sends POST /companies/query with qualified_only and limit', async () => {
  const calls = [];
  const sampleCompany = { id: 'comp_1', name: 'Acme Corp', domain: 'acme.com' };
  const client = createClient({
    apiKey: 'test-key-123',
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return mockResponse({ status: 200, body: { companies: [sampleCompany] } });
    },
  });

  const res = await client.queryCompanies({ search: 'Acme', limit: 15, qualifiedOnly: true });
  assert.equal(res.companies.length, 1);
  assert.equal(res.companies[0].name, 'Acme Corp');
  assert.equal(calls[0].url, 'https://app.autotouch.ai/api/companies/query');
  assert.deepEqual(JSON.parse(calls[0].init.body), {
    qualified_only: true,
    limit: 15,
    search: 'Acme',
  });
});

test('API error responses parse string and FastAPI array details', async () => {
  assert.equal(
    extractErrorMessage(422, { detail: [{ msg: 'Field required' }, { msg: 'Invalid type' }] }),
    'Field required; Invalid type'
  );
  assert.equal(extractErrorMessage(401, { detail: 'Invalid API key' }), 'Invalid API key');

  const client = createClient({
    apiKey: 'bad-key',
    fetchImpl: async () => mockResponse({ status: 401, body: { detail: 'Unauthorized' } }),
  });

  await assert.rejects(
    () => client.authCheck(),
    (err) => err instanceof AutotouchApiError && err.status === 401 && err.message === 'Unauthorized'
  );
});

test('formatMcpConfig returns valid JSON pointing to hosted MCP server', () => {
  const parsed = JSON.parse(formatMcpConfig());
  assert.equal(parsed.servers.autotouch.type, 'http');
  assert.equal(parsed.servers.autotouch.url, MCP_SERVER_URL);
});

test('QuickPick formatters produce readable labels and preserve record', () => {
  const leadItem = formatLeadQuickPickItem({
    id: 'l1',
    first_name: 'Alex',
    last_name: 'Rivera',
    title: 'VP of Sales',
    company_name: 'Acme Corp',
    email: 'alex@acme.com',
    lead_status: 'qualified',
  });
  assert.equal(leadItem.label, 'Alex Rivera');
  assert.equal(leadItem.description, 'VP of Sales · Acme Corp');
  assert.equal(leadItem.detail, 'alex@acme.com · qualified');

  const companyItem = formatCompanyQuickPickItem({
    id: 'c1',
    name: 'Acme Corp',
    domain: 'acme.com',
    industry: 'Software',
    city: 'New York',
    country: 'United States',
    company_size: '51-200',
  });
  assert.equal(companyItem.label, 'Acme Corp');
  assert.equal(companyItem.description, 'acme.com · Software');
  assert.equal(companyItem.detail, 'New York, United States · 51-200');
});
