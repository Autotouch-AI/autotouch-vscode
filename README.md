# Autotouch AI for VS Code, Cursor & Windsurf

[Autotouch](https://www.autotouch.ai) is the AI-first sales engagement platform that brings all the right outbound context into one place for growing sales teams. Account research, buying signals, verified emails and mobiles, multichannel sequences, a parallel dialer, and CRM history live together so AI agents and reps work from the full picture, whether you automate outreach or have reps review and approve drafts.

This official extension connects [Autotouch AI](https://www.autotouch.ai) to VS Code, Cursor, and Windsurf by registering the hosted Autotouch MCP server and adding quick commands to search leads and companies from your editor.

## Features

- **Automatic MCP Server Registration**: Registers the hosted Autotouch AI MCP server (`https://app.autotouch.ai/api/connected-apps/mcp`, Streamable HTTP with OAuth) when supported by your editor, plus a one-click command to copy the ready-to-paste MCP configuration for Cursor, Windsurf, or manual `.vscode/mcp.json` setup.
- **Search Leads**: Query your Autotouch leads by name, email, job title, or company from the Command Palette and inspect full JSON details in an editor tab.
- **Search Companies**: Query your Autotouch companies by name or domain and inspect full JSON details in an editor tab.
- **Secure Credential Storage**: Stores your scoped Developer API Key (`stk_...`) using VS Code `SecretStorage` — never written to workspace files or plain-text settings.

## Setup

### 1. Connect via MCP (OAuth)

In VS Code (1.99+ with MCP support), the extension registers the **Autotouch AI MCP Server** automatically.

For Cursor, Windsurf, or manual configuration in `.vscode/mcp.json`, run **Autotouch: Copy MCP Server Config** from the Command Palette (`Cmd+Shift+P` / `Ctrl+Shift+P`), or add:

```json
{
  "servers": {
    "autotouch": {
      "type": "http",
      "url": "https://app.autotouch.ai/api/connected-apps/mcp"
    }
  }
}
```

When prompted, sign in with your Autotouch account via OAuth. See the [MCP Connection Guide](https://www.autotouch.ai/docs/api/connect-chatgpt-claude) for full details.

### 2. Configure a Developer API Key (for Lead & Company Search)

1. Generate a scoped Developer API Key (`stk_...`) with `leads:read` and `companies:read` scopes in Autotouch Settings (see the [API Quickstart](https://www.autotouch.ai/docs/api/quickstart)).
2. Open the Command Palette (`Cmd+Shift+P` / `Ctrl+Shift+P`) and run **Autotouch: Set Developer API Key**.
3. Paste your key. The extension verifies it against `GET /api/auth/check` and saves it in VS Code `SecretStorage`.

## Commands

| Command | Description |
| --- | --- |
| `Autotouch: Set Developer API Key` | Validate and store your Developer API Key in VS Code `SecretStorage`. |
| `Autotouch: Search Leads` | Search Autotouch leads and open the selected lead record as JSON. |
| `Autotouch: Search Companies` | Search Autotouch companies and open the selected company record as JSON. |
| `Autotouch: Copy MCP Server Config` | Copy the hosted Autotouch MCP server JSON config to your clipboard. |
| `Autotouch: Open Documentation` | Open the Autotouch MCP and API documentation in your browser. |

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `autotouch.apiBaseUrl` | `https://app.autotouch.ai/api` | Base URL for the Autotouch Developer API. |

## Links & Documentation

- [Autotouch AI](https://www.autotouch.ai) — AI-first sales engagement platform
- [Connect via MCP](https://www.autotouch.ai/docs/api/connect-chatgpt-claude) — OAuth MCP setup for editors and AI clients
- [API Quickstart](https://www.autotouch.ai/docs/api/quickstart) — Developer API keys, scopes, and endpoints
- [Integrations](https://www.autotouch.ai/integrations) — Attio, HubSpot, Salesforce, CLI, MCP, and developer tools
- [Source & Issues](https://github.com/Autotouch-AI/autotouch-vscode)

## License

[MIT](LICENSE)

- **VS Code Marketplace:** https://marketplace.visualstudio.com/items?itemName=autotouch-ai.autotouch-ai
- **Open VSX Registry:** https://open-vsx.org/extension/autotouch-ai/autotouch-ai
