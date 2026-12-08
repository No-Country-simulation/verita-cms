import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { evaluateToolCall } from './protect-files.mjs';

const REPO_CWD = '/workspace/verita-cms';

test('bloquea lectura y escritura de archivos .env reales y secrets/', () => {
  for (const path of [
    `${REPO_CWD}/.env`,
    `${REPO_CWD}/apps/api/.env`,
    `${REPO_CWD}/apps/web/.env.local`,
    `${REPO_CWD}/secrets/stripe.key`,
  ]) {
    const res = evaluateToolCall({
      cwd: REPO_CWD,
      toolCall: { name: 'read_file', args: { Path: path } },
    });
    assert.equal(res.decision, 'deny', `debió bloquear ${path}`);
  }
});

test('permite leer y editar archivos .env.example', () => {
  for (const path of [
    `${REPO_CWD}/.env.example`,
    `${REPO_CWD}/apps/api/.env.example`,
    `${REPO_CWD}/apps/web/.env.example`,
  ]) {
    const res = evaluateToolCall({
      cwd: REPO_CWD,
      toolCall: { name: 'read_file', args: { Path: path } },
    });
    assert.equal(res.decision, 'allow', `debió permitir ${path}`);
  }
});

test('exige force_ask al escribir archivos protegidos y permite leerlos', () => {
  const protectedPaths = [
    `${REPO_CWD}/apps/api/prisma/schema.prisma`,
    `${REPO_CWD}/apps/api/prisma/migrations/20261020000000_billing_core/migration.sql`,
    `${REPO_CWD}/apps/api/warehouse/migrations/0005_bi_statistics.sql`,
    `${REPO_CWD}/docker-compose.yml`,
    `${REPO_CWD}/infra/nginx/nginx.conf`,
    `${REPO_CWD}/.husky/pre-commit`,
    `${REPO_CWD}/.github/workflows/ci.yml`,
    `${REPO_CWD}/package.json`,
    `${REPO_CWD}/package-lock.json`,
  ];

  for (const path of protectedPaths) {
    assert.equal(
      evaluateToolCall({ cwd: REPO_CWD, toolCall: { name: 'read_file', args: { Path: path } } }).decision,
      'allow',
      `debió permitir lectura de ${path}`,
    );
    assert.equal(
      evaluateToolCall({ cwd: REPO_CWD, toolCall: { name: 'edit_file', args: { Path: path } } }).decision,
      'force_ask',
      `debió exigir force_ask al editar ${path}`,
    );
  }
});

test('permite editar código normal y package.json de workspaces', () => {
  for (const path of [
    `${REPO_CWD}/apps/api/src/modules/testimonials/services/testimonials.service.ts`,
    `${REPO_CWD}/apps/web/src/features/auth/components/login-form.tsx`,
    `${REPO_CWD}/docs/sad.md`,
  ]) {
    const res = evaluateToolCall({
      cwd: REPO_CWD,
      toolCall: { name: 'edit_file', args: { Path: path } },
    });
    assert.equal(res.decision, 'allow', `debió permitir ${path}`);
  }
});

test('bloquea comandos peligrosos o acceso a .env desde run_command', () => {
  for (const cmd of [
    'npx prisma migrate deploy',
    'npx prisma db push',
    'sudo rm -f /tmp/x',
    'rm -rf ./dist',
    'git push --force origin main',
    'cat .env',
    'cat apps/api/.env',
    'cat secrets/token.txt',
  ]) {
    const res = evaluateToolCall({
      cwd: REPO_CWD,
      toolCall: { name: 'run_command', args: { CommandLine: cmd } },
    });
    assert.equal(res.decision, 'deny', `debió bloquear comando: ${cmd}`);
  }
});

test('permite comandos seguros y lectura de .env.example por terminal', () => {
  for (const cmd of [
    'npm test',
    'npm run lint',
    'git status -sb',
    'cat .env.example',
    'cp .env.example apps/api/.env.example',
  ]) {
    const res = evaluateToolCall({
      cwd: REPO_CWD,
      toolCall: { name: 'run_command', args: { CommandLine: cmd } },
    });
    assert.equal(res.decision, 'allow', `debió permitir comando: ${cmd}`);
  }
});

test('se ejecuta correctamente desde .agents/ como lo invoca Antigravity CLI', () => {
  const agentsDir = resolve(process.cwd(), '.agents');
  const stdout = execFileSync(process.execPath, ['../scripts/hooks/protect-files.mjs'], {
    cwd: agentsDir,
    input: JSON.stringify({
      cwd: process.cwd(),
      toolCall: { name: 'read_file', args: { Path: `${process.cwd()}/.env` } },
    }),
    encoding: 'utf8',
  });
  const parsed = JSON.parse(stdout);
  assert.equal(parsed.decision, 'deny');
});
