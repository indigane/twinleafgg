/**
 * Card Catalog Service
 *
 * Provides card and set information for the integration API.
 * This service exposes the card catalog to outer projects for deck-building UIs.
 */

import {
  Card,
  CardManager,
  CardType,
  EnergyCard,
  EnergyType,
  Format,
  PokemonCard,
  PowerType,
  Stage,
  SuperType,
  TrainerCard,
  TrainerType,
} from 'ptcg-server';
import { Injectable } from '@angular/core';
import {
  AbilityInfo,
  AttackInfo,
  CardCatalogFilter,
  CardInfo,
  DeckIssue,
  DeckIssueCode,
  SetInfo,
} from './integration-types';
import { ensureCardManagerInitialized } from '../local-cards-bootstrap';

@Injectable({ providedIn: 'root' })
export class CardCatalogService {
  private cachedCards: CardInfo[] | null = null;
  private cachedSets: SetInfo[] | null = null;

  /**
   * Get all available cards, optionally filtered.
   */
  getCards(filter?: CardCatalogFilter): CardInfo[] {
    this.ensureInitialized();

    let cards = this.getAllCardInfos();

    if (filter) {
      if (filter.sets && filter.sets.length > 0) {
        const setFilter = new Set(filter.sets.map(s => s.toUpperCase()));
        cards = cards.filter(c => setFilter.has(c.set.toUpperCase()));
      }

      if (filter.superTypes && filter.superTypes.length > 0) {
        const typeFilter = new Set(filter.superTypes);
        cards = cards.filter(c => typeFilter.has(c.superType));
      }

      if (filter.format !== undefined) {
        // Filter by format legality
        // For now we just check card's declared format, but this could be enhanced
        // to check regulation marks and rotation dates
        cards = cards.filter(c => this.isCardLegalInFormat(c, filter.format!));
      }
    }

    return cards;
  }

  /**
   * Get all available sets.
   */
  getSets(): SetInfo[] {
    this.ensureInitialized();

    if (this.cachedSets) {
      return this.cachedSets;
    }

    const cardManager = CardManager.getInstance();
    const allCards = cardManager.getAllCards();

    // Group cards by set code
    const setMap = new Map<string, { name: string; count: number }>();

    for (const card of allCards) {
      const setCode = card.set;
      if (!setMap.has(setCode)) {
        setMap.set(setCode, { name: this.getSetName(setCode), count: 0 });
      }
      setMap.get(setCode)!.count++;
    }

    this.cachedSets = Array.from(setMap.entries()).map(([code, info]) => ({
      code,
      name: info.name,
      cardCount: info.count,
    }));

    return this.cachedSets;
  }

  /**
   * Get a single card by its fullName.
   */
  getCard(fullName: string): CardInfo | undefined {
    this.ensureInitialized();

    const cardManager = CardManager.getInstance();
    const card = cardManager.getCardByName(fullName);

    if (!card) {
      return undefined;
    }

    return this.cardToCardInfo(card);
  }

  /**
   * Validate a deck and return any issues.
   * This returns issues but does NOT block - the outer project decides policy.
   */
  validateDeck(cardNames: string[], format?: Format): {
    valid: boolean;
    issues: DeckIssue[];
    deckTypes: CardType[];
  } {
    this.ensureInitialized();

    const issues: DeckIssue[] = [];
    const cardManager = CardManager.getInstance();
    const deckTypes: CardType[] = [];

    // Check for unknown cards first
    const unknownCards: string[] = [];
    const knownCards: Card[] = [];

    for (const name of cardNames) {
      const card = cardManager.getCardByName(name);
      if (!card) {
        unknownCards.push(name);
      } else {
        knownCards.push(card);
      }
    }

    if (unknownCards.length > 0) {
      issues.push({
        code: 'UNKNOWN_CARD',
        message: `Unknown cards: ${unknownCards.join(', ')}`,
        cards: unknownCards,
      });
    }

    // Check deck size (60 cards)
    if (cardNames.length !== 60) {
      issues.push({
        code: 'WRONG_SIZE',
        message: `Deck must contain exactly 60 cards (found ${cardNames.length})`,
      });
    }

    // Check for basic Pokemon
    const hasBasicPokemon = knownCards.some(
      c => c instanceof PokemonCard && c.stage === Stage.BASIC
    );
    if (!hasBasicPokemon) {
      issues.push({
        code: 'NO_BASIC_POKEMON',
        message: 'Deck must contain at least one Basic Pokemon',
      });
    }

    // Count card copies
    const cardCounts = new Map<string, number>();
    for (const name of cardNames) {
      cardCounts.set(name, (cardCounts.get(name) || 0) + 1);
    }

    // Check 4-copy limit (excluding basic energy)
    const tooManyCards: string[] = [];
    for (const [name, count] of cardCounts) {
      if (count > 4) {
        const card = cardManager.getCardByName(name);
        // Basic energy is exempt from the 4-copy rule
        if (card instanceof EnergyCard && card.energyType === EnergyType.BASIC) {
          continue;
        }
        tooManyCards.push(name);
      }
    }
    if (tooManyCards.length > 0) {
      issues.push({
        code: 'TOO_MANY_COPIES',
        message: 'Maximum 4 copies of each card allowed (except Basic Energy)',
        cards: tooManyCards,
      });
    }

    // Check ACE SPEC limit (1 per deck)
    const aceSpecCards = knownCards.filter(c => c.tags?.includes('ACE_SPEC'));
    if (aceSpecCards.length > 1) {
      issues.push({
        code: 'TOO_MANY_ACE_SPEC',
        message: 'Only 1 ACE SPEC card allowed per deck',
        cards: aceSpecCards.map(c => c.fullName),
      });
    }

    // Check Radiant limit (1 per deck)
    const radiantCards = knownCards.filter(c => c.tags?.includes('RADIANT'));
    if (radiantCards.length > 1) {
      issues.push({
        code: 'TOO_MANY_RADIANT',
        message: 'Only 1 Radiant Pokemon allowed per deck',
        cards: radiantCards.map(c => c.fullName),
      });
    }

    // Collect deck types (Pokemon types)
    const typeSet = new Set<CardType>();
    for (const card of knownCards) {
      if (card instanceof PokemonCard && card.cardType) {
        typeSet.add(card.cardType);
      }
    }
    deckTypes.push(...typeSet);

    return {
      valid: issues.length === 0,
      issues,
      deckTypes,
    };
  }

  /**
   * Clear cached data (useful for testing or reinitialization).
   */
  clearCache(): void {
    this.cachedCards = null;
    this.cachedSets = null;
  }

  private ensureInitialized(): void {
    ensureCardManagerInitialized();
  }

  private getAllCardInfos(): CardInfo[] {
    if (this.cachedCards) {
      return this.cachedCards;
    }

    const cardManager = CardManager.getInstance();
    const allCards = cardManager.getAllCards();

    this.cachedCards = allCards.map(card => this.cardToCardInfo(card));
    return this.cachedCards;
  }

  private cardToCardInfo(card: Card): CardInfo {
    const info: CardInfo = {
      fullName: card.fullName,
      name: card.name,
      set: card.set,
      setNumber: card.setNumber || '',
      superType: card.superType,
      regulationMark: card.regulationMark,
      tags: card.tags || [],
    };

    if (card instanceof PokemonCard) {
      info.cardType = card.cardType;
      info.stage = card.stage;
      info.hp = card.hp;
      info.evolvesFrom = card.evolvesFrom || undefined;

      // Map attacks
      if (card.attacks && card.attacks.length > 0) {
        info.attacks = card.attacks.map(attack => ({
          name: attack.name,
          cost: attack.cost,
          damage: attack.damage,
          text: attack.text || '',
        }));
      }

      // Map abilities (powers with type ABILITY)
      if (card.powers && card.powers.length > 0) {
        info.abilities = card.powers
          .filter(p => p.powerType === PowerType.ABILITY)
          .map(power => ({
            name: power.name,
            text: power.text || '',
          }));
      }
    }

    if (card instanceof TrainerCard) {
      info.trainerType = card.trainerType;
      info.text = card.text || '';
    }

    if (card instanceof EnergyCard) {
      info.energyType = card.energyType;
      info.provides = card.provides || [];
      info.text = card.text || '';
    }

    return info;
  }

  private isCardLegalInFormat(card: CardInfo, format: Format): boolean {
    // Basic implementation - could be enhanced with regulation mark checking
    // For now, all cards are considered legal unless we add specific ban lists
    return true;
  }

  private getSetName(setCode: string): string {
    // Map set codes to display names
    // This is a partial mapping - could be expanded
    const setNames: Record<string, string> = {
      // Scarlet & Violet Era
      SVI: 'Scarlet & Violet',
      PAL: 'Paldea Evolved',
      OBF: 'Obsidian Flames',
      MEW: 'Pokemon 151',
      PAR: 'Paradox Rift',
      PAF: 'Paldean Fates',
      TEF: 'Temporal Forces',
      TWM: 'Twilight Masquerade',
      SFA: 'Shrouded Fable',
      SCR: 'Stellar Crown',
      SSP: 'Surging Sparks',
      PRE: 'Prismatic Evolution',
      SVE: 'Scarlet & Violet Energy',

      // Sword & Shield Era
      SSH: 'Sword & Shield',
      RCL: 'Rebel Clash',
      DAA: 'Darkness Ablaze',
      VIV: 'Vivid Voltage',
      SHF: 'Shining Fates',
      BST: 'Battle Styles',
      CRE: 'Chilling Reign',
      EVS: 'Evolving Skies',
      CEL: 'Celebrations',
      FST: 'Fusion Strike',
      BRS: 'Brilliant Stars',
      ASR: 'Astral Radiance',
      LOR: 'Lost Origin',
      SIT: 'Silver Tempest',
      CRZ: 'Crown Zenith',

      // Sun & Moon Era
      SUM: 'Sun & Moon',
      GRI: 'Guardians Rising',
      BUS: 'Burning Shadows',
      SLG: 'Shining Legends',
      CIN: 'Crimson Invasion',
      UPR: 'Ultra Prism',
      FLI: 'Forbidden Light',
      CES: 'Celestial Storm',
      LOT: 'Lost Thunder',
      TEU: 'Team Up',
      UNB: 'Unbroken Bonds',
      UNM: 'Unified Minds',
      HIF: 'Hidden Fates',
      CEC: 'Cosmic Eclipse',

      // XY Era
      XY: 'XY',
      FLF: 'Flashfire',
      FFI: 'Furious Fists',
      PHF: 'Phantom Forces',
      PRC: 'Primal Clash',
      ROS: 'Roaring Skies',
      AOR: 'Ancient Origins',
      BKT: 'BREAKthrough',
      BKP: 'BREAKpoint',
      FCO: 'Fates Collide',
      STS: 'Steam Siege',
      EVO: 'Evolutions',
      GEN: 'Generations',

      // Black & White Era
      BLW: 'Black & White',
      EPO: 'Emerging Powers',
      NVI: 'Noble Victories',
      NXD: 'Next Destinies',
      DEX: 'Dark Explorers',
      DRX: 'Dragons Exalted',
      DRV: 'Dragon Vault',
      BCR: 'Boundaries Crossed',
      PLS: 'Plasma Storm',
      PLF: 'Plasma Freeze',
      PLB: 'Plasma Blast',
      LTR: 'Legendary Treasures',

      // HGSS Era
      HS: 'HeartGold SoulSilver',
      UL: 'Unleashed',
      UD: 'Undaunted',
      TM: 'Triumphant',
      CL: 'Call of Legends',

      // Retro
      BS: 'Base Set',
      JU: 'Jungle',
      FO: 'Fossil',
      TR: 'Team Rocket',
    };

    return setNames[setCode] || setCode;
  }
}
