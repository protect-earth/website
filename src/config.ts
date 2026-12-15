// Site configuration
export const siteConfig = {
	name: 'Protect Earth',
	tagline: 'Creating and restoring ecosystems in the UK',
	charityNumber: '1192453',

	contact: {
		email: 'help@protect.earth',
		phone: { label: '+44 (0) 300 302 0065', link: 'tel:+443003020065' },
	},

	social: {
		threads: 'https://www.threads.net/@protectearthuk',
		instagram: 'https://instagram.com/ProtectEarthUK',
		facebook: 'https://facebook.com/ProtectEarthUK',
	},

	achievements: {
		treesPlanted: 177152,
		survivalRate: 73.26,
		hedgerowsMeters: 5180,
		acresRestored: 400,
		acresUnderManagement: 248,
		volunteerHours: 14236,
	},

	// Corporate tree calculator tiers refer to products in the on-site sponsorship catalog
	sponsorship: {
		tiers: [
			{ trees: 100, handle: 'plant-100-trees' },
			{ trees: 25, handle: 'plant-10-trees' },
			{ trees: 5, handle: 'plant-5-trees' },
			{ trees: 1, handle: 'tree' },
		],
		steps: [25, 50, 100, 250, 500, 1000, 2500, 5000, 10000],
		presets: [100, 500, 1000, 5000],
		min: 25,
		max: 50000,
		defaultTrees: 1000,
		invoiceThreshold: 5000,
		maintenanceYears: 3,
	},

	analytics: {
		fathomSiteId: 'OHKWVQNB',
	},

	// Sites to ignore from API data
	ignoredSites: ['Burnsall', 'Donkeywell Farm', 'Newcastle Emlyn', 'Wraxall'],

	categories: {
		'woodland-management': 'Woodland Management',
		'woodland-creation': 'Woodland Creation',
		'conservation-biodiversity': 'Conservation & Biodiversity',
		'invasive-species': 'Invasive Species',
		'updates-progress': 'Updates & Progress',
		'community-volunteering': 'Community & Volunteering',
		'sustainable-farming': 'Sustainable Farming',
		'climate-environment': 'Climate & Environment',
		'policy-funding': 'Policy & Funding',
		'wildlife-habitats': 'Wildlife & Habitats',
	},

	timezone: 'Europe/London',
} as const;
