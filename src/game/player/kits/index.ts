import { ClassId } from '../../ids.ts';
import type { Kit } from '../kit.ts';
import { bidder } from './bidder.ts';
import { eater } from './eater.ts';
import { mourner } from './mourner.ts';
import { ringer } from './ringer.ts';
import { sexton } from './sexton.ts';
import { teller } from './teller.ts';

/** A function and not a table, because these files read each other while they load. */
export function kitFor(cls: number): Kit {
  switch (cls) {
    case ClassId.Ringer: return ringer;
    case ClassId.Sexton: return sexton;
    case ClassId.Teller: return teller;
    case ClassId.Bidder: return bidder;
    case ClassId.Eater: return eater;
    default: return mourner;
  }
}
