'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');

const CONFIG_PATH = path.join(os.homedir(), '.tsenumrc.json');

const DEFAULTS = {
  outputDir: '',
  style: 'auto',
  quote: 'double',
  semi: true,
  headerComment: true,
  ext: '.json,.csv',
};

function loadConfigRaw() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    }
  } catch {
    // Ignore parse errors
  }
  return {};
}

function saveConfig(config) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2) + '\n', 'utf-8');
}

function loadConfig() {
  return { ...DEFAULTS, ...loadConfigRaw() };
}

function parseGenerateFlags(flags = {}) {
  const config = loadConfig();
  return {
    output: flags.output || null,
    style: flags.style || config.style || 'auto',
    name: flags.name || null,
    rootName: flags.rootName || null,
    quote: flags.quote || config.quote || 'double',
    semi: flags.semi !== undefined ? flags.semi : config.semi,
    headerComment: flags.headerComment !== undefined ? flags.headerComment : config.headerComment,
  };
}

module.exports = { loadConfigRaw, saveConfig, loadConfig, parseGenerateFlags, DEFAULTS, CONFIG_PATH };
