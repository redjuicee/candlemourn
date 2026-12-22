/** The Bidder. Not built yet: borrows what the Mourner does under its own numbers. docs/CLASSES.md says what it is to become. */
import { ClassId, ModelId, SkillId } from '../../ids.ts';
import type { Kit } from '../kit.ts';
import { standIn } from './standin.ts';

export const bidder: Kit = standIn(ClassId.Bidder, ModelId.Bidder, [SkillId.Knock, SkillId.Ask, SkillId.Lift, SkillId.CloseRanks, SkillId.BlackHorse, SkillId.WholeVillage, SkillId.ExcuseMe, SkillId.Chrism]);
