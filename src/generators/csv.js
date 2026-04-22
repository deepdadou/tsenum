'use strict';

const {
  sanitizeIdentifier,
  makeHeaderComment,
  getQuote,
  getSemi,
} = require('../utils');

/**
 * Parse a CSV string and generate a TypeScript enum.
 * @param {string} csvStr - The raw CSV string
 * @param {object} opts - Generation options
 * @returns {string} TypeScript source code
 */
function generateFromCSV(csvStr, opts = {}) {
  const quote = getQuote(opts.quote);
  const semi = getSemi(opts.semi);
  const enumName = opts.enumName || 'Enum';

  // Parse CSV: support both comma and newline separated values
  const entries = parseCSV(csvStr);

  if (entries.length === 0) {
    return '';
  }

  // Determine structure
  if (entries.length === 1) {
    // Single row of values → simple enum
    return generateSimpleEnum(entries[0], enumName, quote, semi);
  } else if (entries.length === 2 && entries[1].length === entries[0].length) {
    // Two rows: first = names, second = values → enum with values
    return generateMappedEnum(entries[0], entries[1], enumName, quote, semi);
  } else if (entries[0].length === 2 && entries.length > 1) {
    // Two columns: first = key, second = value → enum with values
    const keys = entries.map((row) => row[0]);
    const values = entries.map((row) => row[1]);
    return generateMappedEnum(keys, values, enumName, quote, semi);
  } else if (entries[0].length === 1 && entries.length > 1) {
    // Single column → simple enum
    const values = entries.map((row) => row[0]);
    return generateSimpleEnum(values, enumName, quote, semi);
  } else {
    // Multi-column: generate an interface for columns and enum for the name column
    return generateMultiColumnEnum(entries, enumName, quote, semi);
  }
}

/**
 * Parse CSV string into a 2D array.
 */
function parseCSV(csvStr) {
  const lines = csvStr.trim().split(/\r?\n/);
  const result = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Simple CSV parsing (handles quoted fields)
    const row = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (ch === '"') {
        if (inQuotes && i + 1 < trimmed.length && trimmed[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        row.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    row.push(current.trim());
    result.push(row);
  }

  return result;
}

/**
 * Generate a simple enum from an array of values (all string values).
 */
function generateSimpleEnum(values, enumName, quote, semi) {
  const lines = [];

  if (semi === ';') {
    lines.push(makeHeaderComment());
  } else {
    lines.push(makeHeaderComment());
  }

  lines.push(`export enum ${enumName} {`);

  for (let i = 0; i < values.length; i++) {
    const raw = values[i];
    if (!raw) continue;
    const safeKey = sanitizeIdentifier(raw);
    const isLast = i === values.length - 1 || !values[i + 1];
    const suffix = isLast ? '' : ',';
    lines.push(`  ${safeKey} = ${quote}${raw}${quote}${suffix}`);
  }

  lines.push(`}${semi}`);
  return lines.join('\n') + '\n';
}

/**
 * Generate an enum from key-value pairs.
 */
function generateMappedEnum(keys, values, enumName, quote, semi) {
  const lines = [makeHeaderComment()];

  lines.push(`export enum ${enumName} {`);

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const value = values[i];
    if (!key) continue;

    const safeKey = sanitizeIdentifier(key);
    const isLast = i === keys.length - 1 || !keys[i + 1];
    const suffix = isLast ? '' : ',';

    if (!isNaN(value) && value.trim() !== '') {
      lines.push(`  ${safeKey} = ${Number(value)}${suffix}`);
    } else {
      lines.push(`  ${safeKey} = ${quote}${value}${quote}${suffix}`);
    }
  }

  lines.push(`}${semi}`);
  return lines.join('\n') + '\n';
}

/**
 * Generate types from multi-column CSV data.
 */
function generateMultiColumnEnum(entries, enumName, quote, semi) {
  const lines = [makeHeaderComment()];

  if (entries.length === 0) return lines.join('\n');

  const headers = entries[0];
  const dataRows = entries.slice(1);

  // Generate interface for the row structure
  lines.push(`export interface ${enumName}Row {`);
  for (let i = 0; i < headers.length; i++) {
    const isLast = i === headers.length - 1;
    const suffix = isLast ? '' : ';';
    const colName = sanitizeIdentifier(headers[i]) || `col${i}`;
    lines.push(`  ${colName}: string${suffix}`);
  }
  lines.push(`}${semi}`);
  lines.push('');

  // Generate enum from the first column
  const firstColValues = dataRows.map((row) => row[0]).filter(Boolean);
  if (firstColValues.length > 0) {
    lines.push(`export enum ${enumName} {`);
    for (let i = 0; i < firstColValues.length; i++) {
      const val = firstColValues[i];
      const safeKey = sanitizeIdentifier(val);
      const isLast = i === firstColValues.length - 1;
      const suffix = isLast ? '' : ',';
      lines.push(`  ${safeKey} = ${quote}${val}${quote}${suffix}`);
    }
    lines.push(`}${semi}`);
  }

  return lines.join('\n') + '\n';
}

module.exports = { generateFromCSV, parseCSV };
