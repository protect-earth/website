// @ts-check
import { defineConfig } from 'astro/config';
import yaml from '@rollup/plugin-yaml';
import netlify from '@astrojs/netlify';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
	site: 'https://protect.earth',
	output: 'static',
	adapter: netlify({ devFeatures: false }),
	compressHTML: true,

	redirects: {
		'/get-involved/people-families': '/get-involved/individuals',
		'/people-and-families/well-help-you-buy-land':
			'/get-involved/individuals/well-help-you-buy-land',
		'/events': '/get-involved/individuals/volunteering',
		'/articles/deep-roots-ancient-woodlands-matter': '/articles/restoring-ancient-woodlands',
		'/articles/ancient-woodlands-places-of-huge-ecological-diversity':
			'/articles/restoring-ancient-woodlands',
		'/articles/restoring-ancient-woodlands-a-practical-guide-from-high-wood':
			'/articles/restoring-ancient-woodlands',
		'/articles/misconception-planting-in-straight-lines-is-lazy-or-bad':
			'/articles/misconceptions-about-tree-planting',
		'/articles/cherry-laurel-may-not-be-the-best-choice-for-your-garden-and-heres-why':
			'/articles/cherry-laurel-the-invasive-species-still-being-sold',
		'/bath': '/warleigh-nature-reserve',
		'/blog/[slug]': '/articles/[slug]',
		'/projects/[slug]': '/sites/[slug]',
		'/blog': '/articles',
		'/donate': '/act-now/general-donation',
		'/projects': '/sites',
		'/act-now/sponsor-trees': '/act-now/sponsor',
	},

	vite: {
		plugins: [yaml()],
	},

	integrations: [mdx(), sitemap()],
});
