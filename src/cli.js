'use strict';

const path = require('path');
const fs = require('fs');

const pkgPath = path.join(__dirname, '..', 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));

function showHelp() {
  console.log(`
@mazhu/tsenum - Generate TypeScript enums and types from JSON/CSV data

Usage:
  tsenum <command> [options] [file]

Commands:
  generate <file>       Generate types from JSON or CSV file
  gen <file>            Alias for generate
  g <file>              Alias for generate
  from-api <url>        Generate types from API response
  api <url>             Alias for from-api
  watch <dir>           Watch directory for file changes
  w <dir>               Alias for watch
  config [set|get|reset]  Manage configuration

Generate Options:
  -o, --output <path>       Output file path (default: stdout)
  --style <style>           Output style: enum, interface, type, const (default: auto)
  --name <name>             Type/enum name (default: inferred from filename)
  --root-name <name>        Root type name for nested JSON
  --quote <style>           Quote style: single, double (default: double)
  --semi                    Add semicolons (default: true)
  --no-semi                 No semicolons
  --no-header-comment       Skip "Auto-generated" header comment

From-API Options:
  -o, --output <path>       Output file path (default: stdout)
  --method <method>         HTTP method (default: GET)
  --header <h>              HTTP header (can be used multiple times)
  --body <data>             Request body
  --name <name>             Root type name (default: inferred)
  --style <style>           Output style (default: auto)

Watch Options:
  -o, --output <dir>        Output directory for generated files
  --ext <extensions>        Comma-separated extensions to watch (default: .json,.csv)

Config Commands:
  config set <key> <value>  Set a config value
  config get [key]          Get config value(s)
  config reset              Reset config to defaults

General:
  -h, --help                Show this help
  -v, --version             Show version number

Examples:
  tsenum generate data.json
  tsenum generate roles.csv -o enums.ts --name Role
  tsenum from-api https://api.example.com/users -o user.ts
  tsenum watch ./schemas -o ./src/types
  tsenum config set style interface

Version: ${pkg.version}
`);
}

function showVersion() {
  console.log(`@mazhu/tsenum v${pkg.version}`);
}

/**
 * Parse CLI arguments into positional and flags.
 */
function parseArgs(argv) {
  const positional = [];
  const flags = {};
  const aliases = {
    o: 'output',
    v: 'version',
    h: 'help',
    n: 'name',
  };

  let i = 0;
  while (i < argv.length) {
    const arg = argv[i];

    if (arg === '--no-semi') {
      flags.semi = false;
      i++;
    } else if (arg === '--no-header-comment') {
      flags.headerComment = false;
      i++;
    } else if (arg.startsWith('--no-')) {
      const key = arg.slice(5);
      flags[key] = false;
      i++;
    } else if (arg.startsWith('--')) {
      const key = arg.slice(2);
      if (key.includes('=')) {
        const [k, v] = key.split('=');
        flags[k] = v;
      } else if (i + 1 < argv.length && !argv[i + 1].startsWith('-')) {
        flags[key] = argv[++i];
      } else {
        flags[key] = true;
      }
      i++;
    } else if (arg.startsWith('-') && arg.length > 1) {
      const key = arg.slice(1);
      const fullKey = aliases[key] || key;
      if (i + 1 < argv.length && !argv[i + 1].startsWith('-')) {
        flags[fullKey] = argv[++i];
      } else {
        flags[fullKey] = true;
      }
      i++;
    } else {
      positional.push(arg);
      i++;
    }
  }

  // Handle --header (can be multiple)
  if (flags.header && !Array.isArray(flags.header)) {
    // Will be handled at command level
  }

  return { positional, flags };
}

module.exports = { showHelp, showVersion, parseArgs };
