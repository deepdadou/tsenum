'use strict';

const https = require('https');
const http = require('http');
const { URL } = require('url');
const { parseGenerateFlags } = require('../config-store');
const { generateFromJSON } = require('../generators/json');
const { writeOutput } = require('./generate');

async function fromApiCommand(args, flags = {}) {
  if (args.length === 0) {
    console.error('Error: No URL specified.');
    console.error('Usage: tsenum from-api <url>');
    process.exit(1);
  }

  const urlStr = args[0];
  let url;
  try {
    url = new URL(urlStr);
  } catch {
    console.error(`Error: Invalid URL: ${urlStr}`);
    process.exit(1);
  }

  const opts = parseGenerateFlags(flags);
  const method = (flags.method || 'GET').toUpperCase();
  const headers = {};

  const rawHeaders = Array.isArray(flags.header) ? flags.header : flags.header ? [flags.header] : [];
  for (const h of rawHeaders) {
    const colonIdx = h.indexOf(':');
    if (colonIdx > 0) {
      const key = h.slice(0, colonIdx).trim();
      const val = h.slice(colonIdx + 1).trim();
      headers[key] = val;
    }
  }

  const inferredName = inferApiName(url, opts.name);
  const jsonStr = await fetchJSON(url, method, headers, flags.body);
  const output = generateFromJSON(jsonStr, {
    ...opts,
    rootName: opts.rootName || inferredName,
  });

  writeOutput(opts.output, output);
}

function inferApiName(url, explicitName) {
  if (explicitName) return explicitName;

  const segments = url.pathname.split('/').filter(Boolean);
  if (segments.length > 0) {
    const last = segments[segments.length - 1];
    const base = last.replace(/\.\w+$/, '');
    return base.charAt(0).toUpperCase() + base.slice(1);
  }

  return 'ApiResponse';
}

function fetchJSON(url, method, headers, body) {
  return new Promise((resolve, reject) => {
    const transport = url.protocol === 'https:' ? https : http;
    const reqHeaders = {
      'Accept': 'application/json',
      ...headers,
    };

    if (body && method !== 'GET' && method !== 'HEAD') {
      reqHeaders['Content-Type'] = 'application/json';
    }

    const req = transport.request(
      {
        hostname: url.hostname,
        port: url.port || (url.protocol === 'https:' ? 443 : 80),
        path: url.pathname + url.search,
        method,
        headers: reqHeaders,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            const redirectUrl = new URL(res.headers.location, url);
            fetchJSON(redirectUrl, method, headers, body).then(resolve, reject);
            return;
          }
          if (res.statusCode >= 400) {
            reject(new Error(`HTTP ${res.statusCode}: ${res.statusMessage}\n${data}`));
            return;
          }
          try {
            JSON.parse(data);
            resolve(data);
          } catch {
            reject(new Error('Failed to parse API response as JSON'));
          }
        });
      }
    );

    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

module.exports = { fromApiCommand };
