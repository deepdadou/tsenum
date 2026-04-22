'use strict';

const path = require('path');
const fs = require('fs');
const { inferName } = require('../utils');
const { parseGenerateFlags } = require('../config-store');
const { generateFromJSON } = require('../generators/json');
const { generateFromCSV } = require('../generators/csv');

/**
 * Generate TypeScript types from a JSON or CSV file.
 */
async function generateCommand(args, flags = {}) {
  const opts = parseGenerateFlags(flags);

  if (args.length === 0) {
    console.error('Error: No input file specified.');
    console.error('Usage: tsenum generate <file.json|file.csv>');
    process.exit(1);
  }

  const filePath = path.resolve(args[0]);

  if (!fs.existsSync(filePath)) {
    console.error(`Error: File not found: ${filePath}`);
    process.exit(1);
  }

  const ext = path.extname(filePath).toLowerCase();
  const inferredName = inferName(filePath, opts.name);
  const content = fs.readFileSync(filePath, 'utf-8');
  let output;

  switch (ext) {
    case '.json':
      output = generateFromJSON(content, {
        ...opts,
        rootName: opts.rootName || inferredName,
      });
      break;
    case '.csv':
      output = generateFromCSV(content, {
        ...opts,
        enumName: opts.name || inferredName,
      });
      break;
    default:
      console.error(`Error: Unsupported file format: ${ext}`);
      console.error('Supported formats: .json, .csv');
      process.exit(1);
  }

  writeOutput(opts.output, output);
}

function writeOutput(outputPath, content) {
  if (outputPath) {
    const dir = path.dirname(path.resolve(outputPath));
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(outputPath, content, 'utf-8');
    console.log(`Generated: ${outputPath}`);
  } else {
    process.stdout.write(content);
  }
}

module.exports = { generateCommand, writeOutput };
