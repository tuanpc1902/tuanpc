import type { translations } from '~alias~/lib/translations';

export type TranslationKey = keyof typeof translations.vi;
export type Translate = (key: TranslationKey) => string;
