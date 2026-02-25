/**
 * Integration API Types
 *
 * These types define the postMessage contract between the TCG simulator
 * (iframe) and the outer project (parent window).
 */

import { CardType, EnergyType, Format, Stage, SuperType, TrainerType } from 'ptcg-server';

// ============================================================================
// Message Types: Outer Project → Simulator
// ============================================================================

export interface GetCardCatalogMessage {
  type: 'getCardCatalog';
  payload: {
    filter?: CardCatalogFilter;
  };
}

export interface ValidateDeckMessage {
  type: 'validateDeck';
  payload: {
    cards: string[];
    format?: Format;
  };
}

export interface StartMatchMessage {
  type: 'startMatch';
  payload: {
    playerDeck: DeckConfig;
    botDeck: DeckConfig;
    settings?: MatchSettings;
  };
}

export interface SetCardImagesUrlMessage {
  type: 'setCardImagesUrl';
  payload: {
    url: string;
  };
}

export type InboundMessage =
  | GetCardCatalogMessage
  | ValidateDeckMessage
  | StartMatchMessage
  | SetCardImagesUrlMessage;

// ============================================================================
// Message Types: Simulator → Outer Project
// ============================================================================

export interface ReadyMessage {
  type: 'ready';
  payload: {
    version: string;
  };
}

export interface CardCatalogMessage {
  type: 'cardCatalog';
  payload: {
    sets: SetInfo[];
    cards: CardInfo[];
  };
}

export interface DeckValidationMessage {
  type: 'deckValidation';
  payload: {
    valid: boolean;
    issues: DeckIssue[];
    deckTypes: CardType[];
  };
}

export interface MatchStartedMessage {
  type: 'matchStarted';
  payload: {
    matchId: string;
  };
}

export interface MatchEndedMessage {
  type: 'matchEnded';
  payload: {
    matchId: string;
    result: MatchResult;
    reason: MatchEndReason;
  };
}

export interface MatchErrorMessage {
  type: 'matchError';
  payload: {
    matchId?: string;
    error: string;
    code: MatchErrorCode;
  };
}

export interface CardImagesSetMessage {
  type: 'cardImagesSet';
  payload: {
    success: boolean;
  };
}

export interface CardImagesErrorMessage {
  type: 'cardImagesError';
  payload: {
    error: string;
  };
}

export type OutboundMessage =
  | ReadyMessage
  | CardCatalogMessage
  | DeckValidationMessage
  | MatchStartedMessage
  | MatchEndedMessage
  | MatchErrorMessage
  | CardImagesSetMessage
  | CardImagesErrorMessage;

// ============================================================================
// Data Types
// ============================================================================

export interface CardCatalogFilter {
  sets?: string[];
  superTypes?: SuperType[];
  format?: Format;
}

export interface DeckConfig {
  cards: string[];
  name?: string;
}

export interface MatchSettings {
  format?: Format;
  timeLimit?: number;
  botDifficulty?: BotDifficulty;
}

export type BotDifficulty = 'easy' | 'medium' | 'hard';

export interface SetInfo {
  code: string;
  name: string;
  cardCount: number;
}

export interface CardInfo {
  fullName: string;
  name: string;
  set: string;
  setNumber: string;
  superType: SuperType;

  // Pokemon-specific
  cardType?: CardType;
  stage?: Stage;
  hp?: number;
  evolvesFrom?: string;

  // Trainer-specific
  trainerType?: TrainerType;

  // Energy-specific
  energyType?: EnergyType;
  provides?: CardType[];

  // Common
  regulationMark?: string;
  tags?: string[];
  text?: string;

  // Attacks (Pokemon)
  attacks?: AttackInfo[];

  // Abilities (Pokemon)
  abilities?: AbilityInfo[];
}

export interface AttackInfo {
  name: string;
  cost: CardType[];
  damage: number;
  text: string;
}

export interface AbilityInfo {
  name: string;
  text: string;
}

export interface DeckIssue {
  code: DeckIssueCode;
  message: string;
  cards?: string[];
}

export type DeckIssueCode =
  | 'WRONG_SIZE'
  | 'NO_BASIC_POKEMON'
  | 'TOO_MANY_COPIES'
  | 'TOO_MANY_ACE_SPEC'
  | 'TOO_MANY_RADIANT'
  | 'TOO_MANY_PRISM_STAR'
  | 'TOO_MANY_STAR'
  | 'PROFESSOR_CONFLICT'
  | 'BOSS_CONFLICT'
  | 'FORMAT_ILLEGAL'
  | 'CARD_BANNED'
  | 'UNKNOWN_CARD';

export type MatchResult = 'win' | 'loss' | 'draw';

export type MatchEndReason =
  | 'knockout'
  | 'prizes'
  | 'deckout'
  | 'concede'
  | 'timeout'
  | 'player_concede'
  | 'player_deckout'
  | 'player_timeout';

export type MatchErrorCode =
  | 'INVALID_DECK'
  | 'GAME_STATE_ERROR'
  | 'UNKNOWN_ERROR';
