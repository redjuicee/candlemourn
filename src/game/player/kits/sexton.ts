/** The Sexton. Not built yet: borrows what the Mourner does under its own numbers. docs/CLASSES.md says what it is to become. */
import { ClassId, ModelId, SkillId } from '../../ids.ts';
import type { Kit } from '../kit.ts';
import { standIn } from './standin.ts';

export const sexton: Kit = standIn(ClassId.Sexton, ModelId.Sexton, [SkillId.Dig, SkillId.Spadeful, SkillId.OpenGrave, SkillId.Headstone, SkillId.LychWay, SkillId.FillIn, SkillId.GoUnder, SkillId.Chrism]);
