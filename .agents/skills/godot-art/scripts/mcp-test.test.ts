// Tests of the MCP handshake probe: node --test .agents/skills/godot-art/scripts/mcp-test.test.ts
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

const probe = join(dirname(fileURLToPath(import.meta.url)), 'mcp-test.mjs');

/** Runs the probe on a config; a probe still running when the test ends is killed (a regression never hangs the suite). */
function run(t: TestContext, config: string) {
	const child = spawn(process.execPath, [probe, config], {
		env: { ...process.env, MCP_TEST_WAIT_MS: '4000' }
	});
	t.after(() => child.kill());
	const { promise, resolve } = Promise.withResolvers<{
		status: number | null;
		stdout: string;
		stderr: string;
	}>();
	let stdout = '';
	let stderr = '';
	child.stdout.on('data', (chunk) => {
		stdout += chunk;
	});
	child.stderr.on('data', (chunk) => {
		stderr += chunk;
	});
	child.on('error', (error) => resolve({ status: null, stdout, stderr: String(error) }));
	child.on('exit', (status) => resolve({ status, stdout, stderr }));
	return promise;
}

/** A temp folder holding a fake stdio server and a config that names it. */
function fixture(t: TestContext, server: string): string {
	const dir = mkdtempSync(join(tmpdir(), 'mcp-test-'));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	writeFileSync(join(dir, 'server.mjs'), server);
	writeFileSync(
		join(dir, 'mcp.json'),
		JSON.stringify({
			mcpServers: {
				fake: { type: 'stdio', command: process.execPath, args: [join(dir, 'server.mjs')] }
			}
		})
	);
	return dir;
}

const ANSWERING = `
import { createInterface } from 'node:readline';
createInterface({ input: process.stdin }).on('line', (line) => {
	const message = JSON.parse(line);
	if (message.id === 1) process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: 1, result: {} }) + '\\n');
	if (message.id === 2) process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: 2, result: { tools: [{ name: 'a' }, { name: 'b' }] } }) + '\\n');
});
`;
const DYING = "console.error('no addon here');\nprocess.exit(2);\n";

test('a stdio server that answers passes with its tool count', { timeout: 20000 }, async (t) => {
	const out = await run(t, join(fixture(t, ANSWERING), 'mcp.json'));
	assert.equal(out.status, 0, out.stderr);
	assert.match(out.stdout, /^PASS fake: 2 tools$/m);
});

test('a stdio server that dies fails with its last stderr line', { timeout: 20000 }, async (t) => {
	const out = await run(t, join(fixture(t, DYING), 'mcp.json'));
	assert.equal(out.status, 1);
	assert.match(out.stdout, /^FAIL fake: .*no addon here\)$/m);
});

/** A web address on a port the OS picks for the test (port 0): nothing else listens there. */
function webFixture(t: TestContext, status: number) {
	const { promise, resolve } = Promise.withResolvers<{ dir: string }>();
	const server = createServer((_request, response) => {
		response.writeHead(status);
		response.end();
	});
	server.listen(0, '127.0.0.1', () => {
		const { port } = server.address() as AddressInfo;
		const dir = mkdtempSync(join(tmpdir(), 'mcp-test-'));
		t.after(() => {
			server.close();
			rmSync(dir, { recursive: true, force: true });
		});
		writeFileSync(
			join(dir, 'mcp.json'),
			JSON.stringify({
				mcpServers: { web: { type: 'http', url: `http://127.0.0.1:${port}/mcp` } }
			})
		);
		resolve({ dir });
	});
	return promise;
}

test(
	'a web address answering 401 is reachable and needs the sign-in',
	{ timeout: 20000 },
	async (t) => {
		const out = await run(t, join((await webFixture(t, 401)).dir, 'mcp.json'));
		assert.equal(out.status, 0, out.stderr);
		assert.match(out.stdout, /^PASS web: HTTP 401 \(reachable, sign in with \/mcp\)$/m);
	}
);

test('a web address answering 500 fails', { timeout: 20000 }, async (t) => {
	const out = await run(t, join((await webFixture(t, 500)).dir, 'mcp.json'));
	assert.equal(out.status, 1);
	assert.match(out.stdout, /^FAIL web: HTTP 500$/m);
});
