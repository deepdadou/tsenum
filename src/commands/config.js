'use strict';

const fs = require('fs');
const { loadConfigRaw, saveConfig, DEFAULTS, CONFIG_PATH } = require('../config-store');

async function configCommand(args) {
  const action = args[0];

  switch (action) {
    case 'set':
      cmdSet(args[1], args[2]);
      break;
    case 'get':
      cmdGet(args[1]);
      break;
    case 'reset':
      cmdReset();
      break;
    default:
      showHelp();
  }
}

function cmdSet(key, value) {
  if (!key) {
    console.error('Error: No key specified.');
    console.error('Usage: tsenum config set <key> <value>');
    process.exit(1);
  }

  const config = loadConfigRaw();

  if (value === 'true') value = true;
  else if (value === 'false') value = false;
  else if (!isNaN(value) && value.trim() !== '') value = Number(value);

  config[key] = value;
  saveConfig(config);
  console.log(`Set ${key} = ${JSON.stringify(value)}`);
}

function cmdGet(key) {
  const config = loadConfigRaw();

  if (key) {
    const value = config[key];
    if (value === undefined) {
      console.log(`${key} = (not set, default: ${JSON.stringify(DEFAULTS[key])})`);
    } else {
      console.log(`${key} = ${JSON.stringify(value)}`);
    }
  } else {
    const merged = { ...DEFAULTS, ...config };
    console.log('Current configuration:');
    for (const [k, v] of Object.entries(merged)) {
      const source = config[k] !== undefined ? 'user' : 'default';
      console.log(`  ${k} = ${JSON.stringify(v)} (${source})`);
    }
    console.log(`\nConfig file: ${CONFIG_PATH}`);
  }
}

function cmdReset() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      fs.unlinkSync(CONFIG_PATH);
      console.log('Configuration reset to defaults.');
    } else {
      console.log('No configuration file found.');
    }
  } catch (err) {
    console.error(`Error resetting config: ${err.message}`);
  }
}

function showHelp() {
  console.log(`
Config Commands:
  tsenum config set <key> <value>   Set a config value
  tsenum config get [key]           Get config value(s)
  tsenum config reset               Reset config to defaults

Available keys:
  outputDir        Output directory for generated files
  style            Output style: auto, enum, interface, type, const
  quote            Quote style: double, single
  semi             Add semicolons: true, false
  headerComment    Add header comment: true, false
  ext              File extensions to watch: ".json,.csv"

Config file: ${CONFIG_PATH}
`);
}

module.exports = { configCommand };
