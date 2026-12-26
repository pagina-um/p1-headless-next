import { SHOP_PROMO_TYPES } from "@/config/shopPromos";

// Position types
export interface GridPosition {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const objectPositions = [
  "top",
  "bottom",
  "center",
  "left",
  "right",
] as const;

export type ObjectPosition = (typeof objectPositions)[number];

// Common fields for all blocks
interface BaseBlock {
  uId: string;
  gridPosition: GridPosition;
  mobilePriority: number | null;
}

// Custom fields for story blocks
export interface CustomPostFields {
  antetitulo?: string;
  chamadaDestaque?: string;
  chamadaManchete?: string;
}

// Specific block types
export interface StoryBlock extends BaseBlock, CustomPostFields {
  blockType: "story";
  databaseId: number;
  postId: string;
  /**
   * Set when the block shows a story written in the repository
   * (src/historias) instead of a WordPress post. databaseId is then 0 and
   * postId is "historia:<slug>"; every layout option works the same.
   */
  historiaSlug?: string;
  title?: string;
  style: "classic" | "modern";
  orientation: "horizontal" | "vertical";
  objectPosition: ObjectPosition;
  hideImage: boolean;
  reverse: boolean;
  expandImage: boolean;
  extraBigTitle: boolean;
  // Controls the background color used for postFields.antetitulo in Classic layout
  // 'auto' uses category detection (opiniao -> blue, otherwise noticia -> primary)
  antetituloColor?: "auto" | "noticia" | "opiniao";
}

export interface CategoryBlock extends BaseBlock {
  blockType: "category";
  wpCategoryId: number;
  wpCategoryName: string;
  postsPerPage: number;
}

export interface StaticBlock extends BaseBlock {
  blockType: "static";
  title: string;
  content: string;
  type: StaticBlockType;
  videoSlot?: string;
}

// Canonical list of static block type strings (runtime + type-level source of truth)
export const STATIC_BLOCK_TYPES = [
  "newsletter",
  "podcast",
  "divider",
  "donation",
  "accountsCounter",
  "bookPresale",
  "bookPresalePrimado",
  "bookPresaleValores",
  ...SHOP_PROMO_TYPES,
  "culturaBanner",
  "memoriaVertical",
  "memoriaHorizontal",
  "culturaFacebook",
  "projecto",
  "historias",
  "revistaSemanal",
  "revistaCultura",
  "videoDestaque",
] as const;

export type StaticBlockType = (typeof STATIC_BLOCK_TYPES)[number];

// Union type for all blocks
export type Block = StoryBlock | CategoryBlock | StaticBlock;

// Grid state
export interface GridState {
  memoriaBlockVersion?: 1;
  videoBlockVersion?: 1;
  culturaMagazineVersion?: 1;
  culturaBlockVersion?: 1;
  // Version 2 requires an explicit editor choice; version 1 could auto-insert.
  culturaFacebookBlockVersion?: 1 | 2;
  blocks: Block[];
  createdAt: string;
}

// Fields that can be overridden
export type OverridableField = "title" | keyof CustomPostFields;

// Block type discriminator
export type BlockType = Block["blockType"];

// Helper type to extract fields that can be modified in settings
export type BlockSettings<T extends Block> = T extends StoryBlock
  ? Pick<
      StoryBlock,
      | "mobilePriority"
      | "style"
      | "orientation"
      | "objectPosition"
      | "reverse"
      | "hideImage"
      | "expandImage"
      | "extraBigTitle"
      | "antetituloColor"
    >
  : T extends CategoryBlock
    ? Pick<CategoryBlock, "mobilePriority" | "postsPerPage">
    : T extends StaticBlock
      ? Pick<StaticBlock, "mobilePriority">
      : never;
