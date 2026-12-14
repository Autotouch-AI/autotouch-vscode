'use strict';

const vscode = require('vscode');
const {
  DEFAULT_BASE_URL,
  MCP_SERVER_URL,
  DOCS_URL,
  createClient,
  formatMcpConfig,
  formatLeadQuickPickItem,
  formatCompanyQuickPickItem,
} = require('./client');

const SECRET_KEY = 'autotouch.developerApiKey';

function getApiBaseUrl() {
  const config = vscode.workspace.getConfiguration('autotouch');
  return config.get('apiBaseUrl', DEFAULT_BASE_URL) || DEFAULT_BASE_URL;
}

async function promptAndStoreApiKey(context) {
  const input = await vscode.window.showInputBox({
    title: 'Autotouch: Set Developer API Key',
    prompt: 'Enter your scoped Autotouch Developer API Key (stk_...). Stored securely in VS Code SecretStorage.',
    placeHolder: 'stk_...',
    password: true,
    ignoreFocusOut: true,
    validateInput(value) {
      if (!value || !value.trim()) {
        return 'Developer API Key cannot be empty.';
      }
      return null;
    },
  });

  if (!input) {
    return null;
  }

  const apiKey = input.trim();
  const baseUrl = getApiBaseUrl();

  let authInfo = null;
  try {
    authInfo = await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: 'Autotouch: Verifying Developer API Key...',
        cancellable: false,
      },
      async () => {
        const client = createClient({ apiKey, baseUrl });
        return client.authCheck();
      }
    );
  } catch (err) {
    const choice = await vscode.window.showWarningMessage(
      `Autotouch API key verification failed (${err.message}). Save key anyway?`,
      'Save Anyway',
      'Cancel'
    );
    if (choice !== 'Save Anyway') {
      return null;
    }
  }

  await context.secrets.store(SECRET_KEY, apiKey);
  const label = authInfo && authInfo.email ? ` (${authInfo.email})` : '';
  vscode.window.showInformationMessage(`Autotouch Developer API Key saved${label}.`);
  return apiKey;
}

async function getOrPromptClient(context) {
  let apiKey = await context.secrets.get(SECRET_KEY);
  if (!apiKey) {
    const action = await vscode.window.showInformationMessage(
      'No Autotouch Developer API Key is configured yet.',
      'Set API Key'
    );
    if (action !== 'Set API Key') {
      return null;
    }
    apiKey = await promptAndStoreApiKey(context);
    if (!apiKey) {
      return null;
    }
  }

  return createClient({
    apiKey,
    baseUrl: getApiBaseUrl(),
  });
}

async function openJsonDocument(record) {
  const doc = await vscode.workspace.openTextDocument({
    content: JSON.stringify(record, null, 2),
    language: 'json',
  });
  await vscode.window.showTextDocument(doc, { preview: true });
}

function registerMcpProvider(context) {
  if (
    vscode.lm &&
    typeof vscode.lm.registerMcpServerDefinitionProvider === 'function' &&
    typeof vscode.McpHttpServerDefinition === 'function'
  ) {
    const provider = {
      provideMcpServerDefinitions() {
        return [
          new vscode.McpHttpServerDefinition(
            'Autotouch AI',
            vscode.Uri.parse(MCP_SERVER_URL)
          ),
        ];
      },
    };
    context.subscriptions.push(
      vscode.lm.registerMcpServerDefinitionProvider('autotouch-mcp', provider)
    );
  }
}

function activate(context) {
  registerMcpProvider(context);

  const setApiKeyCmd = vscode.commands.registerCommand('autotouch.setApiKey', async () => {
    await promptAndStoreApiKey(context);
  });

  const searchLeadsCmd = vscode.commands.registerCommand('autotouch.searchLeads', async () => {
    const client = await getOrPromptClient(context);
    if (!client) {
      return;
    }

    const search = await vscode.window.showInputBox({
      title: 'Autotouch: Search Leads',
      prompt: 'Search leads by name, email, job title, or company (leave empty for recent leads).',
      placeHolder: 'e.g. VP of Sales or acme.com',
    });

    if (search === undefined) {
      return;
    }

    try {
      const { leads } = await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: 'Autotouch: Searching leads...',
          cancellable: false,
        },
        () => client.queryLeads({ search, limit: 25 })
      );

      if (!leads.length) {
        vscode.window.showInformationMessage('No matching Autotouch leads found.');
        return;
      }

      const items = leads.map(formatLeadQuickPickItem);
      const selected = await vscode.window.showQuickPick(items, {
        title: `Autotouch Leads (${leads.length})`,
        placeHolder: 'Select a lead to open JSON details',
        matchOnDescription: true,
        matchOnDetail: true,
      });

      if (selected && selected.record) {
        await openJsonDocument(selected.record);
      }
    } catch (err) {
      vscode.window.showErrorMessage(`Autotouch lead search failed: ${err.message}`);
    }
  });

  const searchCompaniesCmd = vscode.commands.registerCommand(
    'autotouch.searchCompanies',
    async () => {
      const client = await getOrPromptClient(context);
      if (!client) {
        return;
      }

      const search = await vscode.window.showInputBox({
        title: 'Autotouch: Search Companies',
        prompt: 'Search companies by name or website domain (leave empty for recent companies).',
        placeHolder: 'e.g. Acme or acme.com',
      });

      if (search === undefined) {
        return;
      }

      try {
        const { companies } = await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: 'Autotouch: Searching companies...',
            cancellable: false,
          },
          () => client.queryCompanies({ search, limit: 25 })
        );

        if (!companies.length) {
          vscode.window.showInformationMessage('No matching Autotouch companies found.');
          return;
        }

        const items = companies.map(formatCompanyQuickPickItem);
        const selected = await vscode.window.showQuickPick(items, {
          title: `Autotouch Companies (${companies.length})`,
          placeHolder: 'Select a company to open JSON details',
          matchOnDescription: true,
          matchOnDetail: true,
        });

        if (selected && selected.record) {
          await openJsonDocument(selected.record);
        }
      } catch (err) {
        vscode.window.showErrorMessage(`Autotouch company search failed: ${err.message}`);
      }
    }
  );

  const copyMcpConfigCmd = vscode.commands.registerCommand(
    'autotouch.copyMcpConfig',
    async () => {
      const configJson = formatMcpConfig(MCP_SERVER_URL);
      await vscode.env.clipboard.writeText(configJson);
      const action = await vscode.window.showInformationMessage(
        'Autotouch AI MCP server config copied to clipboard.',
        'Open Setup Docs'
      );
      if (action === 'Open Setup Docs') {
        await vscode.env.openExternal(vscode.Uri.parse(DOCS_URL));
      }
    }
  );

  const openDocsCmd = vscode.commands.registerCommand('autotouch.openDocs', async () => {
    await vscode.env.openExternal(vscode.Uri.parse(DOCS_URL));
  });

  context.subscriptions.push(
    setApiKeyCmd,
    searchLeadsCmd,
    searchCompaniesCmd,
    copyMcpConfigCmd,
    openDocsCmd
  );
}

function deactivate() {}

module.exports = {
  activate,
  deactivate,
};
