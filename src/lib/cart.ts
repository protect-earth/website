import type { Money } from './shopify';

export const CART_STORAGE_KEY = 'protect-earth-cart';
export const CART_CHANGED_EVENT = 'protect-earth-cart-changed';

export type CartItem = {
	merchandiseId: string;
	quantity: number;
	sellingPlanId?: string;
	attributes?: { key: string; value: string }[];
	productHandle: string;
	productType?: 'Event';
	productTitle: string;
	productImage?: string;
	variantTitle: string;
	sellingPlanName?: string;
	recurring: boolean;
	unitPrice: Money;
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

function isCartItem(value: unknown): value is CartItem {
	if (!isRecord(value) || !isRecord(value.unitPrice)) return false;
	return (
		typeof value.merchandiseId === 'string' &&
		Number.isInteger(value.quantity) &&
		Number(value.quantity) >= 1 &&
		Number(value.quantity) <= 999 &&
		typeof value.productHandle === 'string' &&
		(value.productType === undefined || value.productType === 'Event') &&
		typeof value.productTitle === 'string' &&
		(value.productImage === undefined || typeof value.productImage === 'string') &&
		typeof value.variantTitle === 'string' &&
		typeof value.recurring === 'boolean' &&
		typeof value.unitPrice.amount === 'string' &&
		typeof value.unitPrice.currencyCode === 'string' &&
		(value.sellingPlanId === undefined || typeof value.sellingPlanId === 'string') &&
		(value.sellingPlanName === undefined || typeof value.sellingPlanName === 'string') &&
		(value.attributes === undefined ||
			(Array.isArray(value.attributes) &&
				value.attributes.every(
					(attribute) =>
						isRecord(attribute) &&
						typeof attribute.key === 'string' &&
						typeof attribute.value === 'string',
				)))
	);
}

function storage(): Storage {
	if (typeof window === 'undefined')
		throw new Error('The shopping cart is only available in a browser');
	return window.localStorage;
}

function itemKey(item: CartItem): string {
	return JSON.stringify([item.merchandiseId, item.sellingPlanId ?? '', item.attributes ?? []]);
}

function saveCart(items: CartItem[]): void {
	storage().setItem(CART_STORAGE_KEY, JSON.stringify(items));
	window.dispatchEvent(new Event(CART_CHANGED_EVENT));
}

export function getCart(): CartItem[] {
	const stored = storage().getItem(CART_STORAGE_KEY);
	if (!stored) return [];
	const items: unknown = JSON.parse(stored);
	if (!Array.isArray(items) || !items.every(isCartItem)) {
		throw new Error('Saved cart data is invalid');
	}
	return items;
}

export function addCartItem(item: CartItem): void {
	addCartItems([item]);
}

export function addCartItems(newItems: CartItem[]): void {
	const items = getCart();
	for (const item of newItems) {
		const existing = items.find((saved) => itemKey(saved) === itemKey(item));
		if (existing) {
			if (existing.quantity + item.quantity > 999) {
				throw new Error('A cart item cannot have a quantity greater than 999');
			}
			existing.quantity += item.quantity;
		} else {
			items.push(item);
		}
	}
	saveCart(items);
}

export function updateCartItemQuantity(key: string, quantity: number): void {
	if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
		throw new Error('Quantity must be between 1 and 999');
	}
	const items = getCart();
	const item = items.find((saved) => itemKey(saved) === key);
	if (!item) throw new Error('Cart item not found');
	item.quantity = quantity;
	saveCart(items);
}

export function removeCartItem(key: string): void {
	const items = getCart();
	const filtered = items.filter((item) => itemKey(item) !== key);
	if (filtered.length === items.length) throw new Error('Cart item not found');
	saveCart(filtered);
}

export function getCartItemKey(item: CartItem): string {
	return itemKey(item);
}
