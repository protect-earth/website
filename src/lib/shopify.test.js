import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, test } from 'node:test';

const require = createRequire(import.meta.resolve('astro'));
const { createServer } = await import(require.resolve('vite'));

process.env.PUBLIC_SHOPIFY_STORE_DOMAIN = 'shopify.test';
process.env.PUBLIC_SHOPIFY_STOREFRONT_TOKEN = 'test-token';

const server = await createServer({
	configFile: false,
	envFile: false,
	envPrefix: 'PUBLIC_',
	optimizeDeps: { noDiscovery: true },
	server: { middlewareMode: true },
	appType: 'custom',
});
const { createCheckout, getCollections, getProduct, getProducts, getTours, productsOfType } =
	await server.ssrLoadModule('/src/lib/shopify.ts');
const originalFetch = globalThis.fetch;
after(async () => {
	globalThis.fetch = originalFetch;
	await server.close();
});

test('fetches all product and collection pages, including collection product pages', async () => {
	const requests = [];
	globalThis.fetch = async (_url, options) => {
		const { query, variables } = JSON.parse(options.body);
		if (query.includes('products(first:') && !query.includes('collection(handle:')) {
			assert.match(query, /\bproductType\b/);
			assert.match(query, /\bisGiftCard\b/);
		}
		requests.push(variables);
		const next = variables.cursor === null;
		const pageInfo = { hasNextPage: next, endCursor: next ? 'next' : null };
		let data;
		if (query.includes('collections(first:')) {
			data = {
				collections: {
					nodes: next
						? [{ handle: 'trees', title: 'Trees', description: 'Plant trees' }]
						: [{ handle: 'nature', title: 'Nature', description: '' }],
					pageInfo,
				},
			};
		} else if (query.includes('collection(handle:')) {
			data = {
				collection: {
					products: { nodes: [{ handle: `${variables.handle}-${next ? 1 : 2}` }], pageInfo },
				},
			};
		} else {
			data = { products: { nodes: [{ handle: next ? 'first' : 'second' }], pageInfo } };
		}
		return new Response(JSON.stringify({ data }), { status: 200 });
	};

	const [products, collections] = await Promise.all([getProducts(), getCollections()]);
	assert.deepEqual(
		products.map((product) => product.handle),
		['first', 'second'],
	);
	assert.deepEqual(collections, [
		{
			handle: 'trees',
			title: 'Trees',
			description: 'Plant trees',
			productHandles: ['trees-1', 'trees-2'],
		},
		{
			handle: 'nature',
			title: 'Nature',
			description: '',
			productHandles: ['nature-1', 'nature-2'],
		},
	]);
	assert.equal(requests.length, 8);
});

test('selects available products by type and optional collection membership', () => {
	const products = [
		{ handle: 'tree', productType: 'Sponsorship', availableForSale: true },
		{ handle: 'beaver-tour', productType: 'Event', availableForSale: true },
		{ handle: 'other-event', productType: 'Event', availableForSale: true },
		{ handle: 'sold-out', productType: 'Event', availableForSale: false },
		{ handle: 'untyped', productType: '', availableForSale: true },
	];
	assert.deepEqual(
		productsOfType(products, 'Sponsorship').map((product) => product.handle),
		['tree'],
	);
	assert.deepEqual(
		productsOfType(products, 'Event', ['tree', 'beaver-tour', 'sold-out']).map(
			(product) => product.handle,
		),
		['beaver-tour'],
	);
	assert.deepEqual(productsOfType(products, 'Event', []), []);
});

test('finds available tours and gift cards only in the Tours collection', async () => {
	globalThis.fetch = async (_url, options) => {
		const { query } = JSON.parse(options.body);
		const pageInfo = { hasNextPage: false, endCursor: null };
		let data;
		if (query.includes('collections(first:')) {
			data = { collections: { nodes: [{ handle: 'tours' }], pageInfo } };
		} else if (query.includes('collection(handle:')) {
			data = {
				collection: {
					products: {
						nodes: ['tour', 'voucher', 'sold-out', 'sponsorship'].map((handle) => ({ handle })),
						pageInfo,
					},
				},
			};
		} else {
			data = {
				products: {
					nodes: [
						{ handle: 'tour', productType: 'Event', isGiftCard: false, availableForSale: true },
						{ handle: 'voucher', productType: 'Event', isGiftCard: true, availableForSale: true },
						{ handle: 'sold-out', productType: 'Event', availableForSale: false },
						{ handle: 'sponsorship', productType: 'Sponsorship', availableForSale: true },
						{ handle: 'other', productType: 'Event', availableForSale: true },
					],
					pageInfo,
				},
			};
		}
		return new Response(JSON.stringify({ data }), { status: 200 });
	};
	const products = await getTours();
	assert.deepEqual(
		products.map(({ handle, isGiftCard }) => [handle, isGiftCard]),
		[
			['tour', false],
			['voucher', true],
		],
	);
});

test('reports a collection that disappears during the build', async () => {
	globalThis.fetch = async (_url, options) => {
		const { query } = JSON.parse(options.body);
		const data = query.includes('collections(first:')
			? {
					collections: {
						nodes: [{ handle: 'missing', title: 'Missing', description: '' }],
						pageInfo: { hasNextPage: false, endCursor: null },
					},
				}
			: { collection: null };
		return new Response(JSON.stringify({ data }), { status: 200 });
	};
	await assert.rejects(getCollections(), /Shopify collection missing not found/);
});

test('fetches all pages of product images', async () => {
	const requests = [];
	globalThis.fetch = async (_url, options) => {
		const { variables } = JSON.parse(options.body);
		requests.push(variables);
		const first = !variables.cursor;
		const images = {
			nodes: [{ url: first ? 'first.jpg' : 'second.jpg', altText: null }],
			pageInfo: { hasNextPage: first, endCursor: first ? 'next' : null },
		};
		return new Response(JSON.stringify({ data: { product: { images } } }), { status: 200 });
	};

	const product = await getProduct('nature');
	assert.deepEqual(
		product.images.nodes.map((image) => image.url),
		['first.jpg', 'second.jpg'],
	);
	assert.deepEqual(requests, [{ handle: 'nature' }, { handle: 'nature', cursor: 'next' }]);
});

test('creates a checkout with multiple product lines', async () => {
	const lines = [
		{ merchandiseId: 'gid://shopify/ProductVariant/1', quantity: 2 },
		{
			merchandiseId: 'gid://shopify/ProductVariant/2',
			quantity: 1,
			sellingPlanId: 'gid://shopify/SellingPlan/3',
			attributes: [{ key: 'Names', value: 'Alex' }],
		},
	];
	let checkoutLines;
	globalThis.fetch = async (_url, options) => {
		const { variables } = JSON.parse(options.body);
		checkoutLines = variables.lines;
		return new Response(
			JSON.stringify({
				data: {
					cartCreate: { cart: { checkoutUrl: 'https://shopify.test/checkout' }, userErrors: [] },
				},
			}),
			{ status: 200 },
		);
	};

	assert.equal(await createCheckout(lines), 'https://shopify.test/checkout');
	assert.deepEqual(checkoutLines, lines);
});

test('does not create an empty checkout', async () => {
	await assert.rejects(createCheckout([]), /no items/);
});
