// Tests of the spec tool: node --test .agents/skills/godot-spec/scripts/spec.test.ts
// Each test builds a throwaway game (specs/, test/ and the template) in the temp folder.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
	changedPaths,
	check,
	impact,
	loadProject,
	main,
	newSpec,
	nextTestCode,
	removeSpec,
	setStatus,
	showSpec,
	writeIndex,
	type Diagnostic
} from './spec.ts';

const TEMPLATE = readFileSync(
	fileURLToPath(new URL('../templates/spec-template.json', import.meta.url)),
	'utf8'
);
const SCORE_TEST = `extends GutTest


func test_t_god_unit_001_add_increases_total() -> void:
	var score := Score.new()
	score.add(5)
	assert_eq(score.total, 5)
`;
const RULE = 'R1 When the game starts, the game shall show the main scene.';
const ACCEPT =
	'A1 (R1) Given a built project, When it starts, Then the main scene shows. [T-GOD-UNIT-001]';

interface SpecText {
	file?: string;
	code?: string;
	title?: string;
	type?: string;
	status?: string;
	summary?: string;
	risk?: string;
	refs?: string[];
	related?: string[];
	tests?: string[];
	intent?: string;
	rules?: string[];
	invariants?: string[];
	acceptance?: string[];
	extra?: string;
}

/** A spec file with defaults that pass the check; only the game's own spec is `GAME` by default. */
function specText(s: SpecText): string {
	const lines = [
		'---',
		`code: ${s.code ?? 'S-GOD-GAME-001'}`,
		`title: ${s.title ?? 'The game runs'}`,
		`type: ${s.type ?? 'GAME'}`,
		`status: ${s.status ?? 'implemented'}`,
		`summary: ${s.summary ?? 'One paragraph.'}`
	];
	if (s.risk) lines.push(`risk: ${s.risk}`);
	lines.push('refs:');
	for (const ref of s.refs ?? ['project.godot']) lines.push(`  - ${ref}`);
	lines.push('related:');
	for (const rel of s.related ?? []) lines.push(`  - ${rel}`);
	lines.push('tests:');
	for (const code of s.tests ?? ['T-GOD-UNIT-001']) lines.push(`  - ${code}`);
	lines.push(
		'---',
		'',
		'## Intent',
		'',
		s.intent ?? 'The game opens on its main scene.',
		'',
		'## Rules',
		''
	);
	for (const rule of s.rules ?? [RULE]) lines.push(`- ${rule}`);
	if (s.invariants?.length)
		lines.push('', '## Invariants', '', ...s.invariants.map((i) => `- ${i}`));
	lines.push('', '## Acceptance', '');
	for (const item of s.acceptance ?? [ACCEPT]) lines.push(`- ${item}`);
	if (s.extra) lines.push('', s.extra);
	return `${lines.join('\n')}\n`;
}

function write(root: string, file: string, text: string): void {
	mkdirSync(dirname(join(root, file)), { recursive: true });
	writeFileSync(join(root, file), text);
}

/** A throwaway game holding the given files on top of the template. */
function project(t: TestContext, files: Record<string, string>): string {
	const root = mkdtempSync(join(tmpdir(), 'spec-test-'));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	write(root, 'specs/spec-template.json', TEMPLATE);
	for (const [file, text] of Object.entries(files)) write(root, file, text);
	return root;
}

/** The valid game: one implemented spec and the test that proves it. */
function base(t: TestContext, files: Record<string, string> = {}): string {
	return project(t, {
		'project.godot': 'config_version=5\n',
		'specs/game/S-GOD-GAME-001.md': specText({}),
		'test/unit/test_score.gd': SCORE_TEST,
		...files
	});
}

/** The problems of a game whose index is current (a rule is never masked by `stale-index`). */
function problems(t: TestContext, files: Record<string, string>): Diagnostic[] {
	const root = base(t, files);
	writeIndex(root);
	return check(root).filter((d) => d.rule !== 'stale-index');
}

const rulesOf = (diagnostics: Diagnostic[]) => diagnostics.map((d) => d.rule);
const lineOf = (text: string, needle: string) =>
	text.split('\n').findIndex((l) => l.includes(needle)) + 1;

test('a valid game checks clean once its index is written', (t) => {
	const root = base(t);
	assert.deepEqual(rulesOf(check(root)), ['stale-index', 'stale-index']);
	writeIndex(root);
	assert.deepEqual(check(root), []);
	const index = readFileSync(join(root, 'specs/INDEX.md'), 'utf8');
	assert.match(index, /\| GAME \| 0 \| 0 \| 1 \| 0 \| 0 \| 1 \|/);
	assert.match(index, /\| `S-GOD-GAME-001` \| The game runs \| implemented \| One paragraph\. \|/);
	const tests = readFileSync(join(root, 'specs/TESTS.md'), 'utf8');
	assert.match(tests, /\| `T-GOD-UNIT-001` \| `test\/unit\/test_score\.gd` \| `S-GOD-GAME-001` \|/);
});

test('the index is checked: a missing or an edited file is stale', (t) => {
	const root = base(t);
	assert.deepEqual(
		check(root).map((d) => [d.file, d.message]),
		[
			['specs/INDEX.md', 'missing: run `just spec index`'],
			['specs/TESTS.md', 'missing: run `just spec index`']
		]
	);
	writeIndex(root);
	writeFileSync(join(root, 'specs/INDEX.md'), '# hand edited\n');
	assert.deepEqual(
		check(root).map((d) => [d.file, d.rule]),
		[['specs/INDEX.md', 'stale-index']]
	);
});

test('a rule or invariant no acceptance item covers is uncovered', (t) => {
	const text = specText({
		rules: [RULE, 'R2 When the player quits, the game shall close.'],
		invariants: ['I1 The game shall never lose a save file.']
	});
	const diags = problems(t, { 'specs/game/S-GOD-GAME-001.md': text });
	assert.deepEqual(
		diags.map((d) => [d.rule, d.line, d.message]),
		[
			['uncovered', lineOf(text, '- R2'), 'R2 is covered by no acceptance item'],
			['uncovered', lineOf(text, '- I1'), 'I1 is covered by no acceptance item']
		]
	);
	const unknown = problems(t, {
		'specs/game/S-GOD-GAME-001.md': specText({ acceptance: [ACCEPT.replace('(R1)', '(R9)')] })
	});
	assert.match(
		unknown.find((d) => d.message.includes('A1'))?.message ?? '',
		/A1 must cover existing rules or invariants \(unknown: R9\)/
	);
});

test('an approved spec plans its tests, a draft may keep placeholders, implemented needs real tests', (t) => {
	const planned = problems(t, {
		'specs/game/S-GOD-GAME-001.md': specText({
			status: 'approved',
			tests: ['T-GOD-UNIT-001', 'T-GOD-SCENE-001'],
			acceptance: [
				ACCEPT,
				'A2 (R1) Given a scene, When it is added, Then it runs. [T-GOD-SCENE-001]'
			]
		})
	});
	assert.deepEqual(planned, []);
	const draft = problems(t, {
		'specs/game/S-GOD-GAME-001.md': specText({
			status: 'draft',
			refs: ['<fill: a file>'],
			tests: ['<fill: a test>'],
			acceptance: ['A1 (R1) <fill: a scenario>'],
			intent: '<fill: a paragraph>'
		}),
		'test/unit/test_score.gd': 'extends GutTest\n'
	});
	assert.deepEqual(draft, []);
	const missing = problems(t, {
		'test/unit/test_score.gd': SCORE_TEST.replace('t_god_unit_001', 't_god_unit_009')
	});
	assert.deepEqual(
		missing.map((d) => [d.rule, d.message]),
		[
			['test-missing', 'T-GOD-UNIT-001 is the name of no test'],
			['test-orphan', 'T-GOD-UNIT-009 is named by no spec']
		]
	);
});

test('tests: lists exactly the codes named in Acceptance', (t) => {
	const diags = problems(t, {
		'specs/game/S-GOD-GAME-001.md': specText({ tests: ['T-GOD-UNIT-001', 'T-GOD-UNIT-002'] })
	});
	assert.deepEqual(rulesOf(diags), ['tests-mismatch', 'test-missing']);
	assert.match(diags[0]?.message ?? '', /T-GOD-UNIT-002/);
});

test('every acceptance item names a test', (t) => {
	const diags = problems(t, {
		'specs/game/S-GOD-GAME-001.md': specText({
			tests: [],
			acceptance: [ACCEPT.replace(' [T-GOD-UNIT-001]', '')]
		})
	});
	assert.deepEqual(rulesOf(diags), ['no-test', 'test-orphan']);
});

test('a test code is defined once, in a file of its kind, and named by a spec', (t) => {
	const duplicate = problems(t, { 'test/unit/test_other.gd': SCORE_TEST });
	assert.deepEqual(rulesOf(duplicate), ['test-duplicate', 'test-duplicate']);
	const kind = problems(t, {
		'test/unit/test_score.gd': 'extends GutTest\n',
		'test/scene/test_score.gd': SCORE_TEST
	});
	assert.deepEqual(
		kind.map((d) => [d.rule, d.message]),
		[['test-kind', 'T-GOD-UNIT-001 is a UNIT code but this is a SCENE test file']]
	);
	const orphan = problems(t, {
		'test/scene/test_scene.gd': SCORE_TEST.replace('t_god_unit_001', 't_god_scene_007')
	});
	assert.deepEqual(
		orphan.map((d) => [d.rule, d.message]),
		[['test-orphan', 'T-GOD-SCENE-007 is named by no spec']]
	);
	const upper = problems(t, {
		'test/unit/test_upper.gd': SCORE_TEST.replace('t_god_unit_001', 'T_GOD_UNIT_003'),
		'specs/game/S-GOD-GAME-001.md': specText({
			tests: ['T-GOD-UNIT-001', 'T-GOD-UNIT-003'],
			acceptance: [
				ACCEPT,
				'A2 (R1) Given an uppercase test name, When tests are read, Then its code counts. [T-GOD-UNIT-003]'
			]
		})
	});
	assert.deepEqual(upper, []);
});

test('an implemented spec names no pending test', (t) => {
	const pending = `${SCORE_TEST}

func test_t_god_unit_002_not_written_yet() -> void:
	pending("not written yet")
	assert_eq(1, 2)
`;
	const skipped = problems(t, {
		'test/unit/test_score.gd': pending,
		'specs/game/S-GOD-GAME-001.md': specText({
			tests: ['T-GOD-UNIT-001', 'T-GOD-UNIT-002'],
			acceptance: [
				ACCEPT,
				'A2 (R1) Given a pending test, When it runs, Then it is reported. [T-GOD-UNIT-002]'
			]
		})
	});
	assert.deepEqual(rulesOf(skipped), ['test-skipped']);
	assert.match(skipped[0]?.message ?? '', /T-GOD-UNIT-002 is pending/);
});

test('codes, files and types agree', (t) => {
	const short = specText({ code: 'S-GOD-GAME-1' });
	const format = problems(t, { 'specs/game/S-GOD-GAME-001.md': short });
	assert.ok(rulesOf(format).includes('code-format'), rulesOf(format).join());
	assert.ok(rulesOf(format).includes('file-name'), rulesOf(format).join());
	const dir = problems(t, { 'specs/mech/S-GOD-GAME-002.md': specText({ code: 'S-GOD-GAME-002' }) });
	assert.deepEqual(rulesOf(dir), ['file-dir']);
	const name = problems(t, { 'specs/game/other.md': specText({ code: 'S-GOD-GAME-002' }) });
	assert.deepEqual(rulesOf(name), ['file-name']);
	const type = problems(t, { 'specs/game/S-GOD-GAME-001.md': specText({ type: 'MECH' }) });
	assert.deepEqual(
		type.map((d) => [d.rule, d.message]),
		[['type-mismatch', "type MECH does not match the code's GAME"]]
	);
	const twice = rulesOf(
		problems(t, { 'specs/game/copy.md': specText({ file: 'copy', code: 'S-GOD-GAME-001' }) })
	);
	assert.ok(twice.includes('duplicate-code'), twice.join());
});

test('refs and related must exist', (t) => {
	const ref = problems(t, { 'specs/game/S-GOD-GAME-001.md': specText({ refs: ['src/nope.gd'] }) });
	assert.deepEqual(
		ref.map((d) => [d.rule, d.line]),
		[['ref-missing', lineOf(specText({ refs: ['src/nope.gd'] }), 'src/nope.gd')]]
	);
	const empty = problems(t, { 'specs/game/S-GOD-GAME-001.md': specText({ refs: [] }) });
	assert.deepEqual(rulesOf(empty), ['refs-empty']);
	const related = problems(t, {
		'specs/game/S-GOD-GAME-001.md': specText({ related: ['S-GOD-MECH-009'] })
	});
	assert.deepEqual(rulesOf(related), ['related-missing']);
});

test('no placeholder outside a draft', (t) => {
	const diags = problems(t, {
		'specs/game/S-GOD-GAME-001.md': specText({ status: 'approved', intent: '<fill: a paragraph>' })
	});
	assert.deepEqual(rulesOf(diags), ['placeholder']);
});

test('sections follow the template', (t) => {
	const unknown = problems(t, {
		'specs/game/S-GOD-GAME-001.md': specText({ extra: '## Legacy\n\n- old rules' })
	});
	assert.deepEqual(
		unknown.map((d) => [d.rule, d.message]),
		[
			[
				'section-unknown',
				'## Legacy is not a section (Intent, Rules, Invariants, Acceptance, Decisions, Errors, Out of scope)'
			]
		]
	);
	const empty = problems(t, { 'specs/game/S-GOD-GAME-001.md': specText({ rules: [] }) });
	assert.ok(rulesOf(empty).includes('section-empty'), rulesOf(empty).join());
	const missing = problems(t, {
		'specs/game/S-GOD-GAME-001.md': specText({}).replace(/## Acceptance[\s\S]*$/, '')
	});
	assert.ok(
		missing.some(
			(d) => d.rule === 'section-missing' && d.message === 'missing section ## Acceptance'
		),
		rulesOf(missing).join()
	);
	const text = specText({});
	const rules = text.indexOf('## Rules');
	const acceptance = text.indexOf('## Acceptance');
	const swapped = problems(t, {
		'specs/game/S-GOD-GAME-001.md':
			text.slice(0, rules) + text.slice(acceptance) + text.slice(rules, acceptance)
	});
	assert.ok(rulesOf(swapped).includes('section-order'), rulesOf(swapped).join());
	const malformed = problems(t, {
		'specs/game/S-GOD-GAME-001.md': specText({ extra: '## Decisions\n\n- because' })
	});
	assert.ok(rulesOf(malformed).includes('item-format'), rulesOf(malformed).join());
});

test('a status moves along the lifecycle only when the spec is ready', (t) => {
	const root = base(t);
	const file = newSpec(root, 'MECH', 'Player moves');
	assert.equal(file, 'specs/mech/S-GOD-MECH-001.md');
	const draft = readFileSync(join(root, file), 'utf8');
	assert.match(draft, /status: draft/);
	assert.match(draft, /- R1 <fill:/);
	assert.match(draft, /- A1 \(R1, I1\) <fill:/);
	assert.throws(
		() => setStatus(root, 'S-GOD-MECH-001', 'implemented'),
		/cannot go from draft to implemented/
	);
	assert.throws(() => setStatus(root, 'S-GOD-MECH-001', 'approved'), /not ready for approved/);
	write(
		root,
		file,
		specText({
			code: 'S-GOD-MECH-001',
			type: 'MECH',
			status: 'draft',
			title: 'Player moves',
			tests: ['T-GOD-UNIT-001']
		})
	);
	setStatus(root, 'S-GOD-MECH-001', 'approved');
	setStatus(root, 'S-GOD-MECH-001', 'implemented');
	assert.match(readFileSync(join(root, file), 'utf8'), /status: implemented\n/);
	assert.throws(
		() => setStatus(root, 'S-GOD-MECH-001', 'draft'),
		/cannot go from implemented to draft/
	);
});

test('next-test skips the codes already taken', (t) => {
	const root = base(t);
	assert.equal(nextTestCode(root, 'UNIT'), 'T-GOD-UNIT-002');
	assert.equal(nextTestCode(root, 'SCENE'), 'T-GOD-SCENE-001');
	assert.throws(() => nextTestCode(root, 'BOGUS'), /unknown test kind BOGUS/);
	assert.throws(() => newSpec(root, 'BOGUS', 'x'), /unknown spec type BOGUS/);
	assert.equal(newSpec(root, 'GAME', 'Second'), 'specs/game/S-GOD-GAME-002.md');
});

test('show, impact and remove', (t) => {
	const root = base(t, {
		'src/player/player.gd': '',
		'test/unit/test_move.gd': SCORE_TEST.replace('t_god_unit_001', 't_god_unit_002'),
		'specs/mech/S-GOD-MECH-001.md': specText({
			code: 'S-GOD-MECH-001',
			type: 'MECH',
			title: 'Player moves',
			refs: ['src/player'],
			related: ['S-GOD-GAME-001'],
			tests: ['T-GOD-UNIT-002'],
			acceptance: [ACCEPT.replace('T-GOD-UNIT-001', 'T-GOD-UNIT-002')]
		})
	});
	const shown = showSpec(root, 'S-GOD-MECH-001');
	assert.match(shown, /## Intent/);
	assert.match(shown, /\n- `S-GOD-GAME-001` The game runs \(implemented\)\n?$/);
	assert.deepEqual(impact(root, ['project.godot', 'src/player/player.gd', 'src/nothing.gd']), [
		{ path: 'project.godot', specs: ['S-GOD-GAME-001'] },
		{ path: 'src/player/player.gd', specs: ['S-GOD-MECH-001'] },
		{ path: 'src/nothing.gd', specs: [] }
	]);
	assert.throws(() => removeSpec(root, 'S-GOD-MECH-001', '  '), /needs a reason/);
	assert.deepEqual(
		removeSpec(root, 'S-GOD-MECH-001', 'Folded into the game spec', 'S-GOD-GAME-001'),
		['T-GOD-UNIT-002']
	);
	const tomb = readFileSync(join(root, 'specs/mech/S-GOD-MECH-001.md'), 'utf8');
	assert.match(tomb, /status: removed\n/);
	assert.match(tomb, /reason: "Folded into the game spec"\n/);
	assert.match(tomb, /replaced_by: S-GOD-GAME-001\n/);
	assert.doesNotMatch(tomb, /## Rules|^- /m);
	writeIndex(root);
	assert.deepEqual(
		check(root).map((d) => [d.rule, d.message]),
		[['test-orphan', 'T-GOD-UNIT-002 is named by no spec']]
	);
	const index = readFileSync(join(root, 'specs/INDEX.md'), 'utf8');
	assert.match(index, /\(removed: Folded into the game spec; see S-GOD-GAME-001\)/);
});

test('a live spec does not relate to a removed one', (t) => {
	const root = base(t);
	removeSpec(root, 'S-GOD-GAME-001', 'Replaced', 'S-GOD-GAME-002');
	write(
		root,
		'specs/game/S-GOD-GAME-002.md',
		specText({ code: 'S-GOD-GAME-002', related: ['S-GOD-GAME-001'] })
	);
	writeIndex(root);
	assert.deepEqual(
		check(root).map((d) => [d.rule, d.message]),
		[['related-removed', 'S-GOD-GAME-001 is removed; see S-GOD-GAME-002']]
	);
});

test('frontmatter: quoted scalars, lists, unknown keys and risk', (t) => {
	const text = specText({ title: '"A: b (quoted) #1"', risk: 'high' }).replace(
		'summary: One paragraph.',
		'summary: One paragraph.\nbogus: 1'
	);
	const root = project(t, {
		'project.godot': 'config_version=5\n',
		'specs/game/S-GOD-GAME-001.md': text,
		'test/unit/test_score.gd': SCORE_TEST
	});
	const spec = loadProject(root).specs[0]!;
	assert.equal(spec.fm?.title, 'A: b (quoted) #1');
	assert.equal(spec.fm?.risk, 'high');
	assert.deepEqual(spec.fm?.refs, ['project.godot']);
	assert.deepEqual(spec.fm?.tests, ['T-GOD-UNIT-001']);
	assert.deepEqual(
		check(root).map((d) => [d.rule, d.line]),
		[
			['frontmatter', lineOf(text, 'bogus:')],
			['stale-index', 1],
			['stale-index', 1]
		]
	);
	writeIndex(root);
	assert.match(
		readFileSync(join(root, 'specs/INDEX.md'), 'utf8'),
		/\| `S-GOD-GAME-001` \| A: b \(quoted\) #1 \| implemented, high \|/
	);
});

test('a stray file in specs/ and a broken template are refused', (t) => {
	const stray = problems(t, { 'specs/game/notes.txt': 'x' });
	assert.deepEqual(
		stray.map((d) => [d.rule, d.file]),
		[['file-unexpected', 'specs/game/notes.txt']]
	);
	const root = base(t);
	writeFileSync(
		join(root, 'specs/spec-template.json'),
		JSON.stringify({ specCode: { prefix: 'X' } })
	);
	assert.throws(() => check(root), /spec-template\.json is invalid:/);
});

test('the CLI prints file:line rule message and exits 1', (t) => {
	const text = specText({ rules: [RULE, 'R2 When the player quits, the game shall close.'] });
	const root = project(t, {
		'project.godot': 'config_version=5\n',
		'specs/game/S-GOD-GAME-001.md': text,
		'test/unit/test_score.gd': SCORE_TEST
	});
	const out: string[] = [];
	const log = console.log;
	console.log = (...args: unknown[]) => {
		out.push(args.join(' '));
	};
	t.after(() => {
		console.log = log;
	});
	assert.equal(main(['check', '--root', root]), 1);
	assert.deepEqual(out, [
		`specs/game/S-GOD-GAME-001.md:${lineOf(text, '- R2')}  uncovered  R2 is covered by no acceptance item`,
		'specs/INDEX.md:1  stale-index  missing: run `just spec index`',
		'specs/TESTS.md:1  stale-index  missing: run `just spec index`',
		'spec check: 3 problems'
	]);
	out.length = 0;
	assert.equal(main(['--root', root, 'index']), 0);
	assert.equal(main(['check', '--root', root]), 1);
	assert.equal(out.at(-1), 'spec check: 1 problem');
	assert.equal(main(['next-test', 'UNIT', '--root', root]), 0);
	assert.equal(out.at(-1), 'T-GOD-UNIT-002');
	assert.equal(main(['bogus', '--root', root]), 2);
});

test('changedPaths lists the files git sees changed, relative to the root', (t) => {
	const root = project(t, {});
	const git = (...args: string[]) =>
		execFileSync('git', ['-c', 'commit.gpgsign=false', ...args], {
			cwd: root,
			encoding: 'utf8',
			env: {
				...process.env,
				GIT_AUTHOR_NAME: 'test',
				GIT_AUTHOR_EMAIL: 'test@test',
				GIT_COMMITTER_NAME: 'test',
				GIT_COMMITTER_EMAIL: 'test@test'
			}
		});
	git('init', '-q');
	write(root, 'src/a.gd', '');
	git('add', '.');
	git('commit', '-qm', 'init');
	write(root, 'src/a.gd', 'x');
	write(root, 'src/b.gd', '');
	assert.deepEqual(changedPaths(root), ['src/a.gd', 'src/b.gd']);
});
