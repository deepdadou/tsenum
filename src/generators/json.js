'use strict';

const {
  inferType,
  isEnumLike,
  toPascalCase,
  sanitizeIdentifier,
  makeHeaderComment,
  getQuote,
  getSemi,
} = require('../utils');

const TS_TYPES = new Set(['string', 'number', 'boolean', 'null', 'undefined', 'unknown', 'any', 'void', 'never', 'object', 'symbol', 'bigint']);

/**
 * Check if an object is a "schema-like" definition (keys are field names, values are type names).
 * E.g., { name: "string", age: "number", active: "boolean" }
 */
function isSchemaLike(data) {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return false;
  const values = Object.values(data);
  return values.length > 0 && values.every((v) => typeof v === 'string' && TS_TYPES.has(v));
}

/**
 * Detect the appropriate output style from JSON data.
 * Returns 'enum', 'interface', or 'const'.
 */
function detectStyle(data) {
  // Schema-like definitions (field: type) → interface
  if (isSchemaLike(data)) {
    return 'interface';
  }

  if (isEnumLike(data)) {
    // Check if it looks like an enum (values are strings/numbers)
    const values = Object.values(data);
    const hasNumber = values.some((v) => typeof v === 'number');
    const hasString = values.some((v) => typeof v === 'string');

    if (hasString && !hasNumber) return 'enum';
    if (hasNumber && !hasString) return 'enum';
    if (hasString && hasNumber) return 'const'; // Mixed: use const object
    return 'enum';
  }

  // Object with object values → interface
  if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
    const values = Object.values(data);
    if (values.length > 0 && values.every((v) => typeof v === 'object' && v !== null && !Array.isArray(v))) {
      // Check if inner objects have primitive values (nested interfaces)
      return 'interface';
    }
  }

  // Array → type alias for array or union
  if (Array.isArray(data)) {
    if (data.length > 0 && data.every((v) => typeof v !== 'object')) {
      // Array of primitives → union enum
      return 'enum';
    }
    return 'type';
  }

  return 'type';
}

/**
 * Determine if a JSON object should generate multiple top-level types
 * (i.e., it's a mapping of name → schema).
 */
function isMultiDefinition(data) {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return false;

  // Check if all values are either enum-like objects or schema objects
  const values = Object.values(data);
  return values.length > 0 && values.every((v) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
    return true;
  });
}

/**
 * Generate TypeScript from JSON data.
 * @param {string} jsonStr - The raw JSON string
 * @param {object} opts - Generation options
 * @returns {string} TypeScript source code
 */
function generateFromJSON(jsonStr, opts = {}) {
  let data;
  try {
    data = JSON.parse(jsonStr);
  } catch (e) {
    throw new Error(`Invalid JSON: ${e.message}`);
  }

  const style = opts.style || 'auto';
  const quote = getQuote(opts.quote);
  const semi = getSemi(opts.semi);
  let lines = [];

  if (opts.headerComment !== false) {
    lines.push(makeHeaderComment());
  }

  if (isMultiDefinition(data)) {
    // Generate multiple types
    for (const [name, value] of Object.entries(data)) {
      const safeName = sanitizeIdentifier(name);
      const itemStyle = style === 'auto' ? detectStyle(value) : style;
      const generated = generateItem(value, safeName, itemStyle, quote, semi);
      lines.push(generated.trim());
      lines.push('');
    }
  } else if (Array.isArray(data)) {
    // Array data
    const name = opts.rootName || 'Generated';
    if (data.length > 0 && data.every((v) => typeof v !== 'object')) {
      // Array of primitives → enum
      lines.push(generateEnumFromArray(data, name, quote, semi));
    } else {
      // Array of objects → interface for items
      const merged = mergeObjects(data.filter((v) => typeof v === 'object' && v !== null));
      lines.push(generateInterface(merged, name, quote, semi));
    }
  } else {
    // Single definition
    const detectedStyle = style === 'auto' ? detectStyle(data) : style;
    const name = opts.rootName || 'Generated';
    lines.push(generateItem(data, name, detectedStyle, quote, semi));
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

function generateItem(data, name, style, quote, semi) {
  if (style === 'enum') {
    if (isEnumLike(data)) {
      return generateEnum(data, name, quote, semi);
    }
    // Fallback
    return generateInterface(data, name, quote, semi);
  }

  if (style === 'const') {
    return generateConstObject(data, name, quote, semi);
  }

  if (style === 'type') {
    if (Array.isArray(data)) {
      return generateTypeAlias(data, name, quote, semi);
    }
    return generateTypeFromObject(data, name, quote, semi);
  }

  // style === 'interface'
  return generateInterface(data, name, quote, semi);
}

/**
 * Generate an enum from a key-value object.
 */
function generateEnum(data, name, quote, semi) {
  const entries = Object.entries(data);
  const lines = [`export enum ${name} {`];

  for (let i = 0; i < entries.length; i++) {
    const [key, value] = entries;
    const safeKey = sanitizeIdentifier(key);
    const isLast = i === entries.length - 1;
    const suffix = isLast ? '' : ',';

    if (typeof value === 'string') {
      lines.push(`  ${safeKey} = ${quote}${value}${quote}${suffix}`);
    } else if (typeof value === 'number') {
      lines.push(`  ${safeKey} = ${value}${suffix}`);
    } else if (typeof value === 'boolean') {
      lines.push(`  ${safeKey} = ${value}${suffix}`);
    }
  }

  lines.push(`}${semi}`);
  return lines.join('\n');
}

/**
 * Generate an enum from an array of primitives.
 */
function generateEnumFromArray(arr, name, quote, semi) {
  const entries = arr.map((v) => [sanitizeIdentifier(String(v)), v]);
  return generateEnum(Object.fromEntries(entries), name, quote, semi);
}

/**
 * Generate a TypeScript interface from an object.
 */
function generateInterface(data, name, quote, semi) {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    // Fallback to type alias
    return generateTypeAlias(data, name, quote, semi);
  }

  const lines = [`export interface ${name} {`];
  const entries = Object.entries(data);

  for (let i = 0; i < entries.length; i++) {
    const [key, value] = entries;
    const isLast = i === entries.length - 1;
    const suffix = isLast ? '' : ';';
    const type = inferType(value);
    lines.push(`  ${key}: ${type}${suffix}`);
  }

  lines.push(`}${semi}`);
  return lines.join('\n');
}

/**
 * Generate a const object assertion.
 */
function generateConstObject(data, name, quote, semi) {
  const lines = [`export const ${name} = {`];
  const entries = Object.entries(data);

  for (let i = 0; i < entries.length; i++) {
    const [key, value] = entries;
    const isLast = i === entries.length - 1;
    const suffix = isLast ? '' : ',';

    if (typeof value === 'string') {
      lines.push(`  ${key}: ${quote}${value}${quote}${suffix}`);
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      lines.push(`  ${key}: ${value}${suffix}`);
    } else if (typeof value === 'object' && value !== null) {
      lines.push(`  ${key}: ${JSON.stringify(value)}${suffix}`);
    }
  }

  lines.push(`} as const${semi}`);
  return lines.join('\n');
}

/**
 * Generate a type alias from data.
 */
function generateTypeAlias(data, name, quote, semi) {
  const type = inferType(data);
  return `export type ${name} = ${type}${semi}`;
}

/**
 * Generate a type from an object (using type literal instead of interface).
 */
function generateTypeFromObject(data, name, quote, semi) {
  if (typeof data !== 'object' || data === null) {
    return generateTypeAlias(data, name, quote, semi);
  }

  if (Array.isArray(data)) {
    const merged = mergeObjects(data.filter((v) => typeof v === 'object' && v !== null));
    return generateTypeFromObject(merged, name, quote, semi);
  }

  const lines = [`export type ${name} = {`];
  const entries = Object.entries(data);

  for (let i = 0; i < entries.length; i++) {
    const [key, value] = entries;
    const isLast = i === entries.length - 1;
    const suffix = isLast ? '' : ';';
    const type = inferType(value);
    lines.push(`  ${key}: ${type}${suffix}`);
  }

  lines.push(`}${semi}`);
  return lines.join('\n');
}

/**
 * Merge multiple objects into one, combining all keys.
 */
function mergeObjects(objects) {
  const merged = {};
  for (const obj of objects) {
    Object.assign(merged, obj);
  }
  return merged;
}

module.exports = { generateFromJSON, detectStyle };
