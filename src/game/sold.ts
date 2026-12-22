/** Sold things that can still be bought back, and what was paid for each: two lists for the page, and only these three functions touch them, always both at once. */
import { TRADE } from './data/home.ts';
import type { HomeState, Item } from './game.ts';

/** Newest first. The oldest one is gone when there are too many. */
export function putSold(home: HomeState, it: Item, price: number) {
  home.soldBack.unshift(it); home.soldFor.unshift(price);
  home.soldBack.length = home.soldFor.length = Math.min(home.soldBack.length, TRADE.soldBack);
}
export function takeSold(home: HomeState, i: number) { home.soldBack.splice(i, 1); home.soldFor.splice(i, 1); }
/** From a save, newest first. */
export function setSold(home: HomeState, things: readonly Item[], prices: readonly number[]) {
  const n = Math.min(things.length, prices.length, TRADE.soldBack);
  home.soldBack = things.slice(0, n); home.soldFor = prices.slice(0, n);
}
