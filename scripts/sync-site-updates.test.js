import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import matter from 'gray-matter';
import { syncSiteUpdates } from './sync-site-updates.js';

test('syncs site relations and nested page content, preserving existing empty-page bodies', async () => {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-site-updates-'));
	const directories = {
		siteUpdatesDir: path.join(root, 'updates'),
		siteMetaDir: path.join(root, 'sites'),
		imagesDir: path.join(root, 'images'),
		tempDir: path.join(root, 'temp'),
	};
	const warnings = [];
	const originalWarn = console.warn;
	const requests = [];
	try {
		fs.mkdirSync(directories.siteMetaDir);
		fs.mkdirSync(directories.siteUpdatesDir);
		fs.writeFileSync(
			path.join(directories.siteMetaDir, 'site.md'),
			'---\nnotionIds:\n  - site-1\n---\n',
		);
		fs.writeFileSync(
			path.join(directories.siteUpdatesDir, 'empty-00000002.md'),
			'---\ntitle: Old\n---\n\n  Existing body  \n',
		);
		fs.writeFileSync(
			path.join(directories.siteUpdatesDir, 'failed-00000003.md'),
			'---\ntitle: Old\n---\n\nSaved body\n',
		);
		const page = (id, title, site) => ({
			id,
			properties: {
				Title: { type: 'title', title: [{ plain_text: title }] },
				Sites: { type: 'relation', relation: [{ id: site }] },
			},
		});
		const list = (id, text, hasChildren = false) => ({
			id,
			type: 'bulleted_list_item',
			has_children: hasChildren,
			bulleted_list_item: { rich_text: [{ plain_text: text }] },
		});
		const notion = {
			databases: {
				retrieve: async ({ database_id }) => {
					assert.equal(database_id, 'database');
					return { data_sources: [{ id: 'source' }] };
				},
			},
			dataSources: {
				query: async () => ({
					results: [
						page('00000001', 'Nested', 'site-1'),
						page('00000002', 'Empty', 'missing-site'),
						page('00000003', 'Failed', 'site-1'),
					],
					has_more: false,
				}),
			},
			blocks: {
				children: {
					list: async ({ block_id }) => {
						requests.push(block_id);
						if (block_id === '00000003') throw new Error('Notion unavailable');
						return {
							results:
								block_id === '00000001'
									? [list('parent', 'Parent', true)]
									: block_id === 'parent'
										? [list('child', 'Child')]
										: [],
							has_more: false,
						};
					},
				},
			},
		};
		console.warn = (message) => warnings.push(message);
		await syncSiteUpdates(notion, 'database', directories);

		const nested = matter(
			fs.readFileSync(path.join(directories.siteUpdatesDir, 'nested-00000001.md')),
		);
		const empty = matter(
			fs.readFileSync(path.join(directories.siteUpdatesDir, 'empty-00000002.md')),
		);
		const failed = matter(
			fs.readFileSync(path.join(directories.siteUpdatesDir, 'failed-00000003.md')),
		);
		assert.equal(nested.data.siteNotionId, 'site-1');
		assert.equal(nested.content.trim(), '- Parent\n  - Child');
		assert.equal(empty.content.trim(), 'Existing body');
		assert.equal(failed.content.trim(), 'Saved body');
		assert.deepEqual(requests, ['00000001', 'parent', '00000002', '00000003']);
		assert.ok(warnings.some((warning) => warning.includes('missing-site')));
		assert.ok(!warnings.some((warning) => warning.includes('site-1')));
		assert.ok(warnings.some((warning) => warning.includes('Preserving existing body')));
		assert.ok(warnings.some((warning) => warning.includes('Notion unavailable')));
	} finally {
		console.warn = originalWarn;
		fs.rmSync(root, { recursive: true, force: true });
	}
});
