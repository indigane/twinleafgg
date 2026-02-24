import { Card } from 'ptcg-server';
import * as PtcgServer from 'ptcg-server';

let cachedLocalRuntimeCards: Card[] | undefined;

export function getLocalRuntimeCards(): Card[] {
  if (cachedLocalRuntimeCards) {
    return cachedLocalRuntimeCards;
  }

  const cards: Card[] = [];
  const seen = new Set<string>();

  for (const value of Object.values(PtcgServer as Record<string, unknown>)) {
    if (!Array.isArray(value) || value.length === 0) {
      continue;
    }

    const maybeCards = value as Array<Partial<Card>>;
    const looksLikeCardArray = maybeCards.every(item => {
      return item && typeof item.fullName === 'string' && typeof item.name === 'string';
    });

    if (!looksLikeCardArray) {
      continue;
    }

    for (const card of value as Card[]) {
      if (!seen.has(card.fullName)) {
        seen.add(card.fullName);
        cards.push(card);
      }
    }
  }

  cachedLocalRuntimeCards = cards;
  return cachedLocalRuntimeCards;
}
