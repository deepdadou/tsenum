'use strict';

const fs = require('fs');
const path = require('path');
const { inferName } = require('../utils');
const { parseGenerateFlags, loadConfig } = require('../config-store');
const { generateFromJSON } = require('../generators/json');
const { generateFromCSV } = require('../generators/csv');
const { writeOutput } = require('./generate');

async function watchCommand(args, flags = {}) {
  if (args.length === 0) {
    console.error('Error: No directory specified.');
    console.error('Usage: tsenum watch <dir>');
    process.exit(1);
  }

  const watchDir = path.resolve(args[0]);
  if (!fs.existsSync(watchDir)) {
    console.error(`Error: Directory not found: ${watchDir}`);
    process.exit(1);
  }

  const opts = parseGenerateFlags(flags);
  const config = loadConfig();
  const outputDir = opts.output || config.outputDir || watchDir;
  const exts = (flags.ext || config.ext || '.json,.csv')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .map((e) => (e.startsWith('.') ? e : '.' + e));

  console.log(`Watching ${watchDir} for ${exts.join(', ')} changes...`);
  console.log(`Output directory: ${path.resolve(outputDir)}`);
  console.log('Press Ctrl+C to stop.\n');

  await generateAll(watchDir, outputDir, exts, opts);

  if (typeof fs.watch === 'function') {
    let debounceTimer = null;

    fs.watch(watchDir, { recursive: true }, (eventType, filename) => {
      if (!filename) return;

      const ext = path.extname(filename).toLowerCase();
      if (!exts.includes(ext)) return;

      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(async () => {
        const filePath = path.join(watchDir, filename);
        if (!fs.existsSync(filePath)) return;

        console.log(`[${new Date().toLocaleTimeString()}] Changed: ${filename}`);
        try {
          await generateFile(filePath, outputDir, ext, opts);
        } catch (err) {
          console.error(`Error processing ${filename}: ${err.message}`);
        }
      }, 200);
    });
  } else {
    console.error('Error: fs.watch is not supported in this environment.');
    process.exit(1);
  }
}

async function generateAll(dir, outputDir, exts, opts) {
  const files = fs.readdirSync(dir).filter((f) =>
    exts.includes(path.extname(f).toLowerCase())
  );

  for (const file of files) {
    const filePath = path.join(dir, file);
    const ext = path.extname(file).toLowerCase();
    try {
      await generateFile(filePath, outputDir, ext, opts);
    } catch (err) {
      console.error(`Error processing ${file}: ${err.message}`);
    }
  }
}

async function generateFile(filePath, outputDir, ext, opts) {
  const baseName = path.basename(filePath, ext);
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
      return;
  }

  const outPath = path.join(outputDir, baseName + '.ts');
  writeOutput(outPath, output);
}

module.exports = { watchCommand };
