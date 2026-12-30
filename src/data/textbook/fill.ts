import type { TBItem } from './types';
import { FILL_A } from './fillA';
import { FILL_B } from './fillB';
import { FILL_C } from './fillC';
import { FILL_D } from './fillD';

/** Items that fill the lessons which had no authored content before. */
export const FILL_ITEMS: TBItem[] = [...FILL_A, ...FILL_B, ...FILL_C, ...FILL_D];
