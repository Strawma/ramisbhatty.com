import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const DATABASE_ID = '17f73704-9818-4f07-a92b-d52caab3ab53';
const MEMBER_IDS = ['bookclub-e2e-alice', 'bookclub-e2e-bob'] as const;
const DRAW_FIXTURE = {
	archiveBookId: 'bookclub-e2e-archive-book',
	archiveCycleId: 'bookclub-e2e-archive-cycle',
	archiveDrawId: 'bookclub-e2e-archive-draw',
	archiveSuggestionId: 'bookclub-e2e-archive-suggestion',
	currentBookId: 'bookclub-e2e-current-book',
	currentCycleId: 'bookclub-e2e-current-cycle',
	currentDrawId: 'bookclub-e2e-current-draw',
	currentSuggestionIds: ['bookclub-e2e-current-suggestion-a', 'bookclub-e2e-current-suggestion-b']
} as const;

function runCf(args: string[]): void {
	const persistDir = process.env.BOOKCLUB_E2E_PERSIST_DIR;
	if (!persistDir) throw new Error('The isolated browser-test database was not configured.');
	execFileSync('pnpm', ['exec', 'cf', ...args, '--local', '--persist-to', persistDir], {
		cwd: process.cwd(),
		stdio: ['ignore', 'inherit', 'inherit'],
		env: { ...process.env, CI: 'true', NO_COLOR: '1', CF_QUIET: '1' }
	});
}

function executeLocalSql(statements: string[]): void {
	const batch = JSON.stringify(statements.map((sql) => ({ sql })));
	runCf(['d1', 'raw', DATABASE_ID, '--batch', batch]);
}

function hashSessionToken(token: string): string {
	return createHash('sha256').update(token).digest('base64url');
}

export default async function globalSetup(): Promise<() => void> {
	runCf(['d1', 'migrations', 'apply', DATABASE_ID]);

	const aliceToken = randomBytes(32).toString('base64url');
	const bobToken = randomBytes(32).toString('base64url');
	const sessionFile = join(tmpdir(), `ramis-bookclub-e2e-${process.pid}.json`);

	executeLocalSql([
		`INSERT INTO bookclub_members (id, username, name, role, invite_code_hash, chat_color)
		 VALUES
		 ('${MEMBER_IDS[0]}', 'e2e-alice', 'E2E Alice', 'admin', 'e2e-hash-alice', '#22d3ee'),
		 ('${MEMBER_IDS[1]}', 'e2e-bob', 'E2E Bob', 'member', 'e2e-hash-bob', '#f472b6')`,
		`INSERT INTO bookclub_sessions (id, member_id, token_hash, expires_at)
		 VALUES
		 ('bookclub-e2e-session-alice', '${MEMBER_IDS[0]}', '${hashSessionToken(aliceToken)}', '2099-01-01T00:00:00.000Z'),
		 ('bookclub-e2e-session-bob', '${MEMBER_IDS[1]}', '${hashSessionToken(bobToken)}', '2099-01-01T00:00:00.000Z')`
	]);

	executeLocalSql([
		`INSERT INTO bookclub_books (id, title, author, started_at, completed_at, created_at)
		 VALUES
		 ('${DRAW_FIXTURE.archiveBookId}', 'Archived Browser Book', 'Archive Author', '2097-01-01T00:00:00.000Z', '2098-01-01T00:00:00.000Z', '2097-01-01T00:00:00.000Z'),
		 ('${DRAW_FIXTURE.currentBookId}', 'Current Browser Book', 'Current Author', '2099-01-01T00:00:00.000Z', NULL, '2099-01-01T00:00:00.000Z')`,
		`INSERT INTO bookclub_cycles (id, status, book_id, opened_at, closed_at, created_at)
		 VALUES
		 ('${DRAW_FIXTURE.archiveCycleId}', 'drawn', '${DRAW_FIXTURE.archiveBookId}', '2097-01-01T00:00:00.000Z', '2097-01-02T00:00:00.000Z', '2097-01-01T00:00:00.000Z'),
		 ('${DRAW_FIXTURE.currentCycleId}', 'drawn', '${DRAW_FIXTURE.currentBookId}', '2099-01-01T00:00:00.000Z', '2099-01-02T00:00:00.000Z', '2099-01-01T00:00:00.000Z')`,
		`INSERT INTO bookclub_suggestions (id, cycle_id, member_id, position, title, author)
		 VALUES
		 ('${DRAW_FIXTURE.archiveSuggestionId}', '${DRAW_FIXTURE.archiveCycleId}', '${MEMBER_IDS[0]}', 1, 'Archived Browser Book', 'Archive Author'),
		 ('${DRAW_FIXTURE.currentSuggestionIds[0]}', '${DRAW_FIXTURE.currentCycleId}', '${MEMBER_IDS[0]}', 1, 'Current Browser Book', 'Current Author'),
		 ('${DRAW_FIXTURE.currentSuggestionIds[1]}', '${DRAW_FIXTURE.currentCycleId}', '${MEMBER_IDS[1]}', 1, 'Alternative Browser Book', 'Alternative Author')`,
		`INSERT INTO bookclub_draws (id, cycle_id, suggestion_id, drawn_by_member_id, drawn_at)
		 VALUES
		 ('${DRAW_FIXTURE.archiveDrawId}', '${DRAW_FIXTURE.archiveCycleId}', '${DRAW_FIXTURE.archiveSuggestionId}', '${MEMBER_IDS[0]}', '2097-01-02T00:00:00.000Z'),
		 ('${DRAW_FIXTURE.currentDrawId}', '${DRAW_FIXTURE.currentCycleId}', '${DRAW_FIXTURE.currentSuggestionIds[0]}', '${MEMBER_IDS[0]}', '2099-01-02T00:00:00.000Z')`
	]);

	writeFileSync(sessionFile, JSON.stringify({ aliceToken, bobToken }), {
		encoding: 'utf8',
		mode: 0o600
	});
	process.env.BOOKCLUB_E2E_SESSION_FILE = sessionFile;

	return () => {
		unlinkSync(sessionFile);
		rmSync(process.env.BOOKCLUB_E2E_PERSIST_DIR!, { recursive: true, force: true });
	};
}
