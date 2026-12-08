#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const WRITE_TOOLS = new Set([
  'write_file',
  'edit_file',
  'replace_file_content',
  'multi_replace_file_content',
  'write_to_file',
]);

const COMMAND_TOOLS = new Set(['run_command', 'execute_command']);

const PROTECTED_WRITE_PATTERNS = [
  /^apps\/api\/prisma\/schema\.prisma$/,
  /^apps\/api\/prisma\/migrations\//,
  /^apps\/api\/warehouse\/migrations\//,
  /^docker-compose\.yml$/,
  /^infra\//,
  /^\.husky\//,
  /^\.github\/workflows\//,
  /^package\.json$/,
  /^package-lock\.json$/,
];

const DENIED_COMMAND_RULES = [
  {
    pattern: /\bprisma\s+migrate\s+deploy\b/i,
    reason: 'Ejecutar `prisma migrate deploy` está bloqueado por política del repo (requiere ejecución humana explícita).',
  },
  {
    pattern: /\bprisma\s+db\s+push\b/i,
    reason: 'Ejecutar `prisma db push` está bloqueado por política del repo (requiere ejecución humana explícita).',
  },
  {
    pattern: /(^|[;&|]\s*)sudo\b/,
    reason: 'El uso de `sudo` está bloqueado por política del repo.',
  },
  {
    pattern: /\brm\s+(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r)\b/,
    reason: 'El comando destructivo `rm -rf` está bloqueado por política del repo.',
  },
  {
    pattern: /\bgit\s+push\b[^\n;&|]*(\s--force\b|\s-f\b|\s--force-with-lease\b)/,
    reason: 'Force push está bloqueado por política del repo.',
  },
];

function normalizePath(rawPath, cwd) {
  if (typeof rawPath !== 'string' || !rawPath.trim()) return '';
  const posix = rawPath.replace(/\\/g, '/').trim();
  if (cwd && (posix.startsWith('/') || /^[A-Za-z]:\//.test(posix))) {
    const rel = relative(resolve(cwd), resolve(rawPath)).replace(/\\/g, '/');
    if (rel && !rel.startsWith('..')) return rel;
  }
  return posix.replace(/^\.\//, '');
}

function isSecretPath(normalizedPath) {
  if (!normalizedPath) return false;
  if (/(^|\/)secrets(\/|$)/i.test(normalizedPath)) return true;
  const base = normalizedPath.split('/').pop() ?? '';
  if (base === '.env.example') return false;
  return base === '.env' || base.startsWith('.env.');
}

function commandTouchesSecret(commandLine) {
  if (typeof commandLine !== 'string' || !commandLine) return false;
  if (/(^|[\s"'=/])secrets(\/|$|[\s"'])/i.test(commandLine)) return true;
  const matches = commandLine.match(/(?:^|[\s"'=/])(\.env(?:\.[\w.-]+)?)(?=$|[\s"'/;|&])/g);
  if (!matches) return false;
  return matches.some((token) => {
    const clean = token.replace(/^[\s"'=/]+/, '');
    return clean !== '.env.example';
  });
}

function extractPaths(args) {
  if (!args || typeof args !== 'object') return [];
  const candidates = [
    args.Path,
    args.path,
    args.TargetFile,
    args.targetFile,
    args.file_path,
    args.AbsolutePath,
  ];
  return candidates.filter((value) => typeof value === 'string' && value.trim().length > 0);
}

function extractCommand(args) {
  if (!args || typeof args !== 'object') return '';
  return args.CommandLine ?? args.commandLine ?? args.command ?? args.cmd ?? '';
}

export function evaluateToolCall(payload) {
  const toolName = String(payload?.toolCall?.name ?? '').toLowerCase();
  const args = payload?.toolCall?.args ?? {};
  const cwd = payload?.cwd ?? '';

  for (const rawPath of extractPaths(args)) {
    const normalized = normalizePath(rawPath, cwd);
    if (isSecretPath(normalized)) {
      return {
        decision: 'deny',
        reason: `Acceso bloqueado al archivo sensible (${normalized}). Los secretos no deben leerse ni editarse desde el agente.`,
      };
    }

    if (WRITE_TOOLS.has(toolName)) {
      for (const pattern of PROTECTED_WRITE_PATTERNS) {
        if (pattern.test(normalized)) {
          return {
            decision: 'force_ask',
            reason: `Modificar ${normalized} requiere confirmación explícita según AGENTS.md.`,
          };
        }
      }
    }
  }

  if (COMMAND_TOOLS.has(toolName)) {
    const commandLine = extractCommand(args);
    if (commandTouchesSecret(commandLine)) {
      return {
        decision: 'deny',
        reason: 'Comando bloqueado: intenta acceder a un archivo .env real o secrets/.',
      };
    }
    for (const rule of DENIED_COMMAND_RULES) {
      if (rule.pattern.test(commandLine)) {
        return { decision: 'deny', reason: rule.reason };
      }
    }
  }

  return { decision: 'allow' };
}

function isDirectExecution() {
  if (!process.argv[1]) return false;
  return resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isDirectExecution()) {
  try {
    const raw = readFileSync(0, 'utf8').trim();
    const payload = raw ? JSON.parse(raw) : {};
    process.stdout.write(`${JSON.stringify(evaluateToolCall(payload))}\n`);
  } catch {
    process.stdout.write(`${JSON.stringify({ decision: 'allow' })}\n`);
  }
}
