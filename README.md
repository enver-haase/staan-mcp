# staan-mcp

A minimal [Model Context Protocol](https://modelcontextprotocol.io) (MCP) server for the
[Staan](https://staan.ai) web search API, a European search API based on Qwant's index.

> **Unofficial.** This project is not affiliated with, endorsed by, or maintained by Staan or Qwant.
> "Staan" is used only to describe which API this server talks to.

## Features

- One tool, `web_search`, that returns title, URL and snippet for each result
- Optional extra passages per result (`max_snippets`). Staan fetches the result pages and returns the passages that best match the query.
- stdio transport, so it works with any MCP client (OpenCode, Claude Code, Claude Desktop, Cursor, …)
- Two dependencies: the official MCP SDK and `zod`
- The API key is read only from the environment. It is never logged or echoed in error messages.

## Requirements

- Node.js 20 or newer (uses the built-in `fetch`)
- A Staan API key from the [Staan console](https://staan.ai/console)

## Installation

```bash
git clone <this-repo-url> staan-mcp
cd staan-mcp
npm install
```

## Configuration

| Variable | Required | Default | Meaning |
|---|---|---|---|
| `STAAN_API_KEY` | yes | – | Your Staan API key |
| `STAAN_MARKET` | no | `de-de` | Default market as a language-country pair, e.g. `en-us` |
| `STAAN_TIMEOUT_MS` | no | `20000` | Request timeout in milliseconds |

### OpenCode (`~/.config/opencode/opencode.json`)

```json
{
  "mcp": {
    "servers": {
      "staan": {
        "type": "local",
        "command": ["node", "/path/to/staan-mcp/server.mjs"],
        "environment": {
          "STAAN_API_KEY": "{env:STAAN_API_KEY}",
          "STAAN_MARKET": "de-de"
        }
      }
    }
  }
}
```

### Claude Code

```bash
claude mcp add staan --env STAAN_API_KEY=$STAAN_API_KEY -- node /path/to/staan-mcp/server.mjs
```

### Generic (`mcpServers` format)

```json
{
  "mcpServers": {
    "staan": {
      "command": "node",
      "args": ["/path/to/staan-mcp/server.mjs"],
      "env": { "STAAN_API_KEY": "your-key" }
    }
  }
}
```

## Tool: `web_search`

| Parameter | Type | Default | Description |
|---|---|---|---|
| `query` | string | – | Search query |
| `market` | string | `STAAN_MARKET` | Language-country pair, e.g. `de-de`, `en-us` |
| `count` | integer 1–20 | 8 | Number of results |
| `max_snippets` | integer 0–10 | 0 | Extra relevant passages per result (0 = off; costs more) |

## API notes

The server calls `GET https://api.staan.ai/v2/search/web` with `q`, `market` and, if set,
`extra_snippets=true&max_snippets=N`, using `Authorization: Bearer <key>`.
These details were taken from an existing open-source integration because Staan's own API reference could not be checked.
If Staan changes its API, please open an issue.

## License

[MIT](LICENSE)
