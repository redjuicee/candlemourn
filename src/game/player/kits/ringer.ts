/** The Ringer. Not built yet: borrows what the Mourner does under its own numbers. docs/CLASSES.md says what it is to become. */
import { ClassId, ModelId, SkillId } from '../../ids.ts';
import type { Kit } from '../kit.ts';
import { standIn } from './standin.ts';

export const ringer: Kit = standIn(ClassId.Ringer, ModelId.Ringer, [SkillId.Toll, SkillId.Peal, SkillId.PassingBell, SkillId.Muffle, SkillId.Sally, SkillId.NineTailors, SkillId.Backstroke, SkillId.Chrism]);
