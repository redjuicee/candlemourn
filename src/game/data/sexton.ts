/**
 * Every number of the Sexton. Metres, seconds, and damage at power 1 (level 1, no keepsakes). docs/CLASSES.md says what they are for.
 * No imports from data/skills.ts here: that file reads this one.
 */
import type { Patch, Shot } from './skills.ts';

/** What its shots and its patches on the floor do besides their damage, by SkillId. */
export const SEXTON_SHOTS: Readonly<Record<number, Partial<Shot>>> = {};
export const SEXTON_PATCHES: Readonly<Record<number, Partial<Patch>>> = {};
