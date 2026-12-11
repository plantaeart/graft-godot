#!/usr/bin/env node
// Handshake test of the MCP servers of a config file: a stdio server gets initialize and tools/list, a web address one
// request (401 = reachable, the sign-in is needed). Usage: node mcp-test.mjs <mcp.json>. Exit 1 when one fails.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const config = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const wait = Number(process.env.MCP_TEST_WAIT_MS ?? 120000);
const initialize = {
	jsonrpc: '2.0',
	id: 1,
	method: 'initialize',
	params: {
		protocolVersion: '2025-06-18',
		capabilities: {},
		clientInfo: { name: 'graft-godot-mcp-test', version: '1.0.0' }
	}
};

/** Starts the server, waits for its answer to `initialize`, asks `tools/list`, prints PASS or FAIL. */
function probeStdio(name, server) {
	const { promise, resolve } = Promise.withResolvers();
	let buffer = '';
	let stderr = '';
	let done = false;
	const finish = (ok, line) => {
		if (done) return;
		done = true;
		clearTimeout(timer);
		child.kill();
		console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${line}`);
		resolve(ok);
	};
	const child = spawn(server.command, server.args ?? [], {
		env: { ...process.env, ...(server.env ?? {}) },
		stdio: ['pipe', 'pipe', 'pipe']
	});
	const timer = setTimeout(
		() =>
			finish(
				false,
				`no answer in ${Math.round(wait / 1000)} s${stderr ? ` (${lastLine(stderr)})` : ''}`
			),
		wait
	);
	const send = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);
	// The server may be gone before we write: its exit (reported below) is the verdict, not this broken pipe.
	child.stdin.on('error', () => {});
	child.stderr.on('data', (chunk) => {
		stderr = (stderr + chunk).slice(-2000);
	});
	child.stdout.on('data', (chunk) => {
		buffer += chunk;
		for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
			const line = buffer.slice(0, at);
			buffer = buffer.slice(at + 1);
			let message;
			try {
				message = JSON.parse(line);
			} catch {
				continue;
			}
			if (message.error) finish(false, JSON.stringify(message.error));
			else if (message.id === 1) {
				send({ jsonrpc: '2.0', method: 'notifications/initialized' });
				send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
			} else if (message.id === 2) {
				const tools = message.result?.tools?.length ?? 0;
				finish(tools > 0, tools > 0 ? `${tools} tools` : 'the server lists no tool');
			}
		}
	});
	child.on('error', (error) => finish(false, error.message));
	child.on('close', (code) =>
		finish(false, `the server exited (${code})${stderr ? ` (${lastLine(stderr)})` : ''}`)
	);
	send(initialize);
	return promise;
}

/** One request to the web address. 401: the server is there and wants the sign-in (/mcp). 200: open, or signed in. */
async function probeWeb(name, server) {
	let status;
	try {
		const response = await fetch(server.url, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				accept: 'application/json, text/event-stream'
			},
			body: JSON.stringify(initialize),
			signal: AbortSignal.timeout(15000)
		});
		status = response.status;
	} catch (error) {
		status = `${error.message}${error.cause?.code ? ` (${error.cause.code})` : ''}`;
	}
	const ok = status === 200 || status === 401;
	console.log(
		`${ok ? 'PASS' : 'FAIL'} ${name}: HTTP ${status}${status === 401 ? ' (reachable, sign in with /mcp)' : ''}`
	);
	return ok;
}

const lastLine = (text) => text.trim().split('\n').at(-1) || '';

let failed = false;
for (const [name, server] of Object.entries(config.mcpServers ?? {})) {
	const ok = server.url ? await probeWeb(name, server) : await probeStdio(name, server);
	failed ||= !ok;
}
process.exitCode = failed ? 1 : 0;
