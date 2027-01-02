import { createContext } from 'react';
import { TYPES, type Species, type Type } from './engine.ts';
import { ROSTER } from './roster.ts';

/** A set of creatures to play with. The sushi ones are built in, and a visitor can load others from their own game. */
export interface Cast {
  id: string;
  types: readonly Type[];
  species: readonly Species[];
}

export const SUSHI: Cast = { id: 'sushi', types: TYPES.slice(0, 15), species: ROSTER };

export const CastContext = createContext<Cast>(SUSHI);
