const domain = import.meta.env.PUBLIC_SHOPIFY_STORE_DOMAIN;
const token = import.meta.env.PUBLIC_SHOPIFY_STOREFRONT_TOKEN;
const apiVersion = import.meta.env.PUBLIC_SHOPIFY_API_VERSION || '2025-01';

// Must match the line item property used by the previous Shopify theme, so fulfilment is unchanged
export const RECIPIENT_NAME_KEY = 'Names';
export const RECIPIENT_EMAIL_KEY = 'Emails';

export type Money = { amount: string; currencyCode: string };
export type Image = { url: string; altText: string | null };

export type SellingPlanAllocation = {
	sellingPlan: { id: string; name: string; recurringDeliveries: boolean };
	priceAdjustments: { price: Money }[];
};

export type BundleComponent = {
	quantity: number;
	productVariant: {
		id: string;
		title: string;
		product: {
			title: string;
			featuredImage: Image | null;
		};
	};
};

export type Variant = {
	id: string;
	title: string;
	availableForSale: boolean;
	selectedOptions: { name: string; value: string }[];
	price: Money;
	sellingPlanAllocations: { nodes: SellingPlanAllocation[] };
	components: { nodes: BundleComponent[] };
};

export function tourVariantOptions(variant: Variant): { date: string; ticketType: string } | null {
	if (variant.selectedOptions.length !== 2) return null;
	const date = variant.selectedOptions.find(
		(option) => option.name.trim().toLowerCase() === 'date',
	);
	const ticketType = variant.selectedOptions.find(
		(option) => option.name.trim().toLowerCase() === 'ticket type',
	);
	if (!date?.value.trim() || !ticketType?.value.trim()) return null;
	return { date: date.value, ticketType: ticketType.value };
}

export function hasTourDates(variants: Variant[]): boolean {
	const selections = new Set<string>();
	return (
		variants.length > 0 &&
		variants.every((variant) => {
			const options = tourVariantOptions(variant);
			if (!options) return false;
			const key = JSON.stringify([options.date, options.ticketType]);
			if (selections.has(key)) return false;
			selections.add(key);
			return true;
		})
	);
}

export type ProductSummary = {
	handle: string;
	title: string;
	productType: string;
	isGiftCard: boolean;
	description: string;
	availableForSale: boolean;
	featuredImage: Image | null;
	priceRange: { minVariantPrice: Money };
};

export type Collection = {
	handle: string;
	title: string;
	description: string;
	productHandles: string[];
};

type CollectionSummary = Omit<Collection, 'productHandles'>;

type Connection<T> = {
	nodes: T[];
	pageInfo: { hasNextPage: boolean; endCursor: string | null };
};

export type Product = ProductSummary & {
	descriptionHtml: string;
	requiresSellingPlan: boolean;
	images: { nodes: Image[] };
	variants: { nodes: Variant[] };
};

export const isConfigured = Boolean(domain && token);

export async function storefront<T>(
	query: string,
	variables: Record<string, unknown> = {},
): Promise<T> {
	if (!isConfigured) throw new Error('Shopify env vars are not set');

	const res = await fetch(`https://${domain}/api/${apiVersion}/graphql.json`, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			'X-Shopify-Storefront-Access-Token': token,
		},
		body: JSON.stringify({ query, variables }),
	});
	if (!res.ok) throw new Error(`Storefront API ${res.status}`);

	const json = await res.json();
	if (json.errors) throw new Error(JSON.stringify(json.errors));
	return json.data as T;
}

const SUMMARY_FIELDS = `
	handle
	title
	productType
	isGiftCard
	description
	availableForSale
	featuredImage { url altText }
	priceRange { minVariantPrice { amount currencyCode } }
`;

const VARIANT_FIELDS = `
			id
			title
			availableForSale
			selectedOptions { name value }
			price { amount currencyCode }
			sellingPlanAllocations(first: 50) {
				nodes {
					sellingPlan { id name recurringDeliveries }
					priceAdjustments { price { amount currencyCode } }
				}
			}
			components(first: 50) {
				nodes {
					quantity
					productVariant {
						id
						title
						product {
							title
							featuredImage { url altText }
						}
					}
				}
			}
`;

const PRODUCT_FIELDS = `
	${SUMMARY_FIELDS}
	descriptionHtml
	requiresSellingPlan
	images(first: 100) {
		nodes { url altText }
		pageInfo { hasNextPage endCursor }
	}
	variants(first: 100) {
		nodes { ${VARIANT_FIELDS} }
		pageInfo { hasNextPage endCursor }
	}
`;

// Returns false (dev) or throws (production build) when Shopify isn't configured
function ensureConfigured(): boolean {
	if (isConfigured) return true;
	if (import.meta.env.PROD) {
		throw new Error('PUBLIC_SHOPIFY_STORE_DOMAIN and PUBLIC_SHOPIFY_STOREFRONT_TOKEN must be set');
	}
	console.warn('[shopify] env vars not set, the store will be empty');
	return false;
}

export async function getProducts(): Promise<ProductSummary[]> {
	if (!ensureConfigured()) return [];

	const products: ProductSummary[] = [];
	let cursor: string | null = null;
	let hasNextPage: boolean;
	do {
		const data: { products: Connection<ProductSummary> } = await storefront(
			`query($cursor: String) {
				products(first: 100, after: $cursor, sortKey: BEST_SELLING) {
					nodes { ${SUMMARY_FIELDS} }
					pageInfo { hasNextPage endCursor }
				}
			}`,
			{ cursor },
		);
		products.push(...data.products.nodes);
		({ hasNextPage, endCursor: cursor } = data.products.pageInfo);
	} while (hasNextPage);
	return products;
}

export function productsOfType(
	products: ProductSummary[],
	productType: string,
	productHandles?: string[],
): ProductSummary[] {
	const handles = productHandles ? new Set(productHandles) : null;
	return products.filter(
		(product) =>
			product.productType === productType &&
			product.availableForSale &&
			(!handles || handles.has(product.handle)),
	);
}

// Tours and tour gift vouchers are the available Event products in the "tours" collection
export async function getTours(): Promise<ProductSummary[]> {
	const [products, collections] = await Promise.all([getProducts(), getCollections()]);
	const tours = collections.find((collection) => collection.handle === 'tours');
	return productsOfType(products, 'Event', tours?.productHandles ?? []);
}

export async function getCollections(): Promise<Collection[]> {
	if (!ensureConfigured()) return [];

	const collections: CollectionSummary[] = [];
	let cursor: string | null = null;
	let hasNextPage: boolean;
	do {
		const data: { collections: Connection<CollectionSummary> } = await storefront(
			`query($cursor: String) {
				collections(first: 100, after: $cursor) {
					nodes { handle title description }
					pageInfo { hasNextPage endCursor }
				}
			}`,
			{ cursor },
		);
		collections.push(...data.collections.nodes);
		({ hasNextPage, endCursor: cursor } = data.collections.pageInfo);
	} while (hasNextPage);

	return Promise.all(
		collections.map(async (collection) => {
			const productHandles: string[] = [];
			let cursor: string | null = null;
			let hasNextPage: boolean;
			do {
				const data: { collection: { products: Connection<{ handle: string }> } | null } =
					await storefront(
						`query($handle: String!, $cursor: String) {
							collection(handle: $handle) {
								products(first: 100, after: $cursor) {
									nodes { handle }
									pageInfo { hasNextPage endCursor }
								}
							}
						}`,
						{ handle: collection.handle, cursor },
					);
				if (!data.collection) throw new Error(`Shopify collection ${collection.handle} not found`);
				productHandles.push(...data.collection.products.nodes.map((product) => product.handle));
				({ hasNextPage, endCursor: cursor } = data.collection.products.pageInfo);
			} while (hasNextPage);
			return { ...collection, productHandles };
		}),
	);
}

export async function getProduct(handle: string): Promise<Product | null> {
	const data = await storefront<{
		product:
			| (Omit<Product, 'images' | 'variants'> & {
					images: Connection<Image>;
					variants: Connection<Variant>;
			  })
			| null;
	}>(`query($handle: String!) { product(handle: $handle) { ${PRODUCT_FIELDS} } }`, { handle });
	if (!data.product) return null;

	const product = data.product;
	let { hasNextPage, endCursor: cursor } = product.images.pageInfo;
	while (hasNextPage) {
		const next: { product: { images: Connection<Image> } | null } = await storefront(
			`query($handle: String!, $cursor: String) {
				product(handle: $handle) {
					images(first: 100, after: $cursor) {
						nodes { url altText }
						pageInfo { hasNextPage endCursor }
					}
				}
			}`,
			{ handle, cursor },
		);
		if (!next.product) throw new Error(`Shopify product ${handle} not found`);
		product.images.nodes.push(...next.product.images.nodes);
		({ hasNextPage, endCursor: cursor } = next.product.images.pageInfo);
	}

	({ hasNextPage, endCursor: cursor } = product.variants.pageInfo);
	while (hasNextPage) {
		const next: { product: { variants: Connection<Variant> } | null } = await storefront(
			`query($handle: String!, $cursor: String) {
				product(handle: $handle) {
					variants(first: 100, after: $cursor) {
						nodes { ${VARIANT_FIELDS} }
						pageInfo { hasNextPage endCursor }
					}
				}
			}`,
			{ handle, cursor },
		);
		if (!next.product) throw new Error(`Shopify product ${handle} not found`);
		product.variants.nodes.push(...next.product.variants.nodes);
		({ hasNextPage, endCursor: cursor } = next.product.variants.pageInfo);
	}
	return product;
}

export type CheckoutLine = {
	merchandiseId: string;
	quantity: number;
	sellingPlanId?: string;
	attributes?: { key: string; value: string }[];
};

// Creates a Shopify-hosted cart and returns its URL, so Shopify handles the cart and checkout
export async function createCheckout(lines: CheckoutLine[]): Promise<string> {
	if (lines.length === 0) throw new Error('Cannot create a checkout with no items');
	const { cartCreate } = await storefront<{
		cartCreate: { cart: { checkoutUrl: string } | null; userErrors: { message: string }[] };
	}>(
		`mutation($lines: [CartLineInput!]!) {
			cartCreate(input: { lines: $lines }) { cart { checkoutUrl } userErrors { message } }
		}`,
		{ lines },
	);

	if (cartCreate.userErrors.length > 0) throw new Error(cartCreate.userErrors[0].message);
	if (!cartCreate.cart) throw new Error(cartCreate.userErrors[0]?.message ?? 'Cart failed');
	return cartCreate.cart.checkoutUrl;
}

export function formatMoney({ amount, currencyCode }: Money): string {
	const value = Number(amount);
	return new Intl.NumberFormat('en-GB', {
		style: 'currency',
		currency: currencyCode,
		minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
		maximumFractionDigits: 2,
	}).format(value);
}

export function imageUrl(url: string, width: number): string {
	return `${url}${url.includes('?') ? '&' : '?'}width=${width}`;
}
