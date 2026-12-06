import manifest from '../data/generated/asset-manifest.json';

const icons = manifest.ui.icons as Record<string, string>;
const manga = manifest.ui.manga as Record<string, string>;
const portraits = manifest.ui.portraits as Record<string, string>;

export const iconPath = (key: string): string => icons[key] ?? `/assets/ui/icons/${key}.svg`;
export const mangaPath = (key: string): string => manga[key] ?? `/assets/ui/manga/${key}.svg`;
export const portraitPath = (key: string): string => portraits[key] ?? `/assets/ui/portraits/${key}.png`;
