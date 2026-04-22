#!/usr/bin/env node

'use strict';

const fs = require('fs');
const path = require('path');
const { generateCommand } = require('./commands/generate');
const { fromApiCommand } = require('./commands/from-api');
const { watchCommand } = require('./commands/watch');
const { configCommand } = require('./commands/config');
const { showHelp, showVersion, parseArgs } = require('./cli');

const args = process.argv.slice(2);
const parsed = parseArgs(args);

async function main() {
  if (parsed.flags.version) {
    showVersion();
    return;
  }

  if (parsed.flags.help || args.length === 0) {
    showHelp();
    return;
  }

  const [command, ...rest] = parsed.positional;

  switch (command) {
    case 'generate':
    case 'gen':
    case 'g':
      await generateCommand(rest, parsed.flags);
      break;
    case 'from-api':
    case 'api':
      await fromApiCommand(rest, parsed.flags);
      break;
    case 'watch':
    case 'w':
      await watchCommand(rest, parsed.flags);
      break;
    case 'config':
    case 'cfg':
      await configCommand(rest, parsed.flags);
      break;
    default:
      if (command && fs.existsSync(command)) {
        await generateCommand([command, ...rest], parsed.flags);
      } else {
        console.error(`Unknown command: ${command}`);
        console.error('Run "tsenum --help" for usage information.');
        process.exit(1);
      }
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
