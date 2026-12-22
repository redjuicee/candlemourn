/** The Teller. Not built yet: borrows what the Mourner does under its own numbers. docs/CLASSES.md says what it is to become. */
import { ClassId, ModelId, SkillId } from '../../ids.ts';
import type { Kit } from '../kit.ts';
import { standIn } from './standin.ts';

export const teller: Kit = standIn(ClassId.Teller, ModelId.Teller, [SkillId.Tell, SkillId.Smoke, SkillId.Skep, SkillId.Honey, SkillId.Crape, SkillId.Queen, SkillId.Drift, SkillId.Chrism]);
