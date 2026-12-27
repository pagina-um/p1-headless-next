"use client";

import { createContext, useContext, useState, useEffect, useRef } from "react";
import { newCulturaMagazine } from "@/utils/culturaMagazineLayout";
import { isShopPromoType } from "@/config/shopPromos";
import { newShopPromoBlock } from "@/utils/shopPromoLayout";
import { newMemoriaBlock, newCulturaBlock, newCulturaFacebookBlock, supportsCulturaFacebookGrid } from "@/utils/homepageLayout";
import { PRIMARY_SLOT, validSlot } from "@/video/model";
import { hasVideoSlot, newVideoBlock } from "@/video/layout";
import { BLOCK_MIN_ROWS, STATIC_BLOCKS } from "@/constants/blocks";
import {
  GridState,
  CategoryBlock,
  StaticBlock,
  StoryBlock,
  OverridableField,
  Block,
} from "@/types";
import type { StaticBlockType } from "@/types";
import * as RGL from "react-grid-layout";
import {
  findEmptySpaces,
  makeNewBlockOccupyFirstEmptySpace,
  visualizeGrid,
} from "@/utils/grid";
import { getStoryPostsIds } from "@/utils/categoryUtils";

type GridContextType = {
  gridState: GridState | undefined;
  isHomepage: boolean;
  isCultura: boolean;
  canAddCulturaFacebook: boolean;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  saveError: boolean;
  showToast: boolean;
  allPostsIdsInStoryBlock: string[];
  setShowToast: (show: boolean) => void;
  handleLayoutChange: (layout: RGL.Layout[]) => void;
  handleDeleteBlock: (uId: string) => void;
  handleSave: () => Promise<void>;
  handleCreateCategoryBlock: (id: number, name: string) => void;
  handleUpdateBlockSettings: (block: Block) => void;
  handleCreateStaticBlock: (title: StaticBlockType, slot?: string) => void;
  handleCreateStoryBlock: (databaseId: number, postId: string) => void;
  handleCreateHistoriaBlock: (slug: string) => void;
  handleClearLayout: () => void;
  handleOverrideStoryBlockField: (
    blockUid: string,
    fieldName: OverridableField,
    fieldText: string
  ) => void;
  handleResetChanges: () => void;
};

const GridContext = createContext<GridContextType | undefined>(undefined);

const initialGridState: GridState = {
  blocks: [],
  createdAt: "",
};

export function GridProvider({
  children,
  apiEndpoint = "/api/grid",
}: {
  children: React.ReactNode;
  apiEndpoint?: string;
}) {
  const canAddCulturaFacebook = supportsCulturaFacebookGrid(apiEndpoint);
  const [gridState, setGridState] = useState<GridState>(initialGridState);
  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const revision = useRef("");
  const [loadError, setLoadError] = useState(false);
  const [conflict, setConflict] = useState(false);
  const originalGridStateRef = useRef<GridState | null>(null);

  // Load initial grid state
  useEffect(() => {
    let active = true;
    const fetchGridState = async () => {
      const response = await fetch(apiEndpoint, { cache: "no-store" });
      if (!response.ok) throw Error("No saved layout");
      const fetchedGridState = await response.json();
      if (!Array.isArray(fetchedGridState?.blocks)) throw Error("Invalid layout");
      if (active) {
        revision.current = response.headers.get("X-Grid-Revision") ?? "";
        setLoadError(false);
        setGridState(fetchedGridState);
        originalGridStateRef.current = JSON.parse(
          JSON.stringify(fetchedGridState)
        );
        setHasUnsavedChanges(false);
      }
    };

    fetchGridState().catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [apiEndpoint]);

  // Check for unsaved changes whenever gridState updates
  useEffect(() => {
    if (!gridState || !originalGridStateRef.current) return;

    const currentBlocks = sortAndNormalizeBlocks(gridState.blocks);
    const originalBlocks = sortAndNormalizeBlocks(
      originalGridStateRef.current.blocks
    );

    const hasChanges =
      JSON.stringify(currentBlocks) !== JSON.stringify(originalBlocks);
    setHasUnsavedChanges(hasChanges);
    if (!hasChanges) {
      setSaveError(false);
      setConflict(false);
    }
  }, [gridState, isSaving]);

  useEffect(() => {
    if (!saveError || !hasUnsavedChanges) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveError, hasUnsavedChanges]);

  const handleClearLayout = () => {
    if (!gridState) return;
    setGridState({ ...gridState, blocks: [] });
  };

  const handleResetChanges = () => {
    if (!originalGridStateRef.current) return;
    setGridState(JSON.parse(JSON.stringify(originalGridStateRef.current)));
    setHasUnsavedChanges(false);
  };

  const handleLayoutChange = (layout: RGL.Layout[]) => {
    if (!gridState) return;
    const updatedBlocks = gridState.blocks.map(
      <T extends Block>(block: T): T => {
        const layoutItem = layout.find((item) => item.i === block.uId);
        if (layoutItem) {
          const baseUpdate = {
            ...block,
            gridPosition: {
              x: layoutItem.x,
              y: layoutItem.y,
              width: layoutItem.w,
              height: layoutItem.h,
            },
          };

          if (block.blockType === "category") {
            return {
              ...baseUpdate,
              postsPerPage: didBlockSizeChange(block, layoutItem)
                ? getPostsPerPageForBlockArea(layoutItem.h, layoutItem.w)
                : block.postsPerPage,
            } as T;
          }

          return baseUpdate as T;
        }
        return block;
      }
    );

    setGridState({ ...gridState, blocks: updatedBlocks });
  };

  const handleDeleteBlock = (uId: string) => {
    if (!gridState) return;
    setGridState({
      ...gridState,
      blocks: gridState.blocks.filter((block) => block.uId !== uId),
    });
  };

  const handleSave = async () => {
    if (!gridState || isSaving || loadError || !originalGridStateRef.current) return;
    setShowToast(false);
    try {
      setIsSaving(true);
      const headers = new Headers({ "Content-Type": "application/json" });
      if (revision.current) headers.set("X-Grid-Revision", revision.current);
      const response = await fetch(apiEndpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(gridState),
      });
      setConflict(response.status === 409);
      const result = response.ok ? await response.json() : null;
      if (result?.revalidated !== true) {
        throw new Error("Unconfirmed layout");
      }

      if (typeof result.revision === "string") revision.current = result.revision;
      originalGridStateRef.current = JSON.parse(JSON.stringify(gridState));
      setSaveError(false);
      setShowToast(true);
    } catch {
      setSaveError(true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateCategoryBlock = (id: number, name: string) => {
    if (!gridState) return;
    const newBlock: CategoryBlock = {
      wpCategoryId: id,
      wpCategoryName: name,
      blockType: "category",
      ...makeNewBlockOccupyFirstEmptySpace(gridState.blocks),
      uId: Date.now().toString(),
      postsPerPage: 3,
      mobilePriority: null,
    };
    setGridState({
      ...gridState,
      blocks: [...gridState.blocks, newBlock],
    });
  };

  const handleCreateStaticBlock = (type: StaticBlockType, slot = PRIMARY_SLOT) => {
    if (!gridState) return;
    if (type === "memoriaVertical" || type === "memoriaHorizontal") {
      if (apiEndpoint !== "/api/grid") return;
      setGridState(previous => ({
        ...previous, memoriaBlockVersion: 1,
        blocks: [...previous.blocks, newMemoriaBlock(previous.blocks, type)],
      }));
      return;
    }
    if (type === "revistaCultura") {
      if (apiEndpoint !== "/api/grid-cultura") return;
      setGridState(previous => {
        if (previous.blocks.some(b => b.blockType === "static" && b.type === type)) return previous;
        return { ...previous, culturaMagazineVersion: 1,
          blocks: [...previous.blocks, newCulturaMagazine(previous.blocks)] };
      });
      return;
    }
    if (isShopPromoType(type)) {
      setGridState(previous => ({
        ...previous,
        blocks: [...previous.blocks, newShopPromoBlock(previous.blocks, type)],
      }));
      return;
    }
    if (type === "culturaBanner" || type === "culturaFacebook") {
      if (type === "culturaBanner" && apiEndpoint !== "/api/grid") return;
      if (type === "culturaFacebook" && !canAddCulturaFacebook) return;
      setGridState(previous => {
        if (type === "culturaBanner" && previous.blocks.some(b => b.blockType === "static" && b.type === type)) return previous;
        return {
          ...previous,
          ...(type === "culturaBanner"
            ? { culturaBlockVersion: 1 as const }
            : { culturaFacebookBlockVersion: 2 as const }),
          blocks: [
            ...previous.blocks,
            type === "culturaBanner"
              ? newCulturaBlock(previous.blocks)
              : newCulturaFacebookBlock(previous.blocks),
          ],
        };
      });
      return;
    }
    if (type === "videoDestaque") {
      if (apiEndpoint !== "/api/grid" || !validSlot(slot) || hasVideoSlot(gridState.blocks, slot)) return;
      setGridState({
        ...gridState,
        videoBlockVersion: 1,
        blocks: [...gridState.blocks, newVideoBlock(gridState.blocks, slot)],
      });
      return;
    }
    const newBlock: StaticBlock = {
      uId: Date.now().toString(),
      title: STATIC_BLOCKS[type].title,
      blockType: "static",
      type,
      ...makeNewBlockOccupyFirstEmptySpace(gridState.blocks),
      content: "Static content",
      mobilePriority: null,
    };
    setGridState({
      ...gridState,
      blocks: [...gridState.blocks, newBlock],
    });
  };

  const handleCreateStoryBlock = (databaseId: number, postId: string) => {
    if (!gridState) return;

    const newBlock: StoryBlock = {
      uId: Date.now().toString(),
      blockType: "story",
      style: "classic",
      databaseId,
      postId,
      mobilePriority: null,
      ...makeNewBlockOccupyFirstEmptySpace(gridState.blocks),
      objectPosition: "center",
      hideImage: false,
      reverse: false,
      expandImage: false,
      extraBigTitle: false,
      antetituloColor: "auto",
    };
    setGridState((prevState: GridState) => ({
      ...prevState,
      blocks: [...prevState.blocks, newBlock],
    }));
  };

  const handleCreateHistoriaBlock = (slug: string) => {
    if (!gridState) return;

    const newBlock: StoryBlock = {
      uId: Date.now().toString(),
      blockType: "story",
      style: "classic",
      databaseId: 0,
      postId: `historia:${slug}`,
      historiaSlug: slug,
      mobilePriority: null,
      ...makeNewBlockOccupyFirstEmptySpace(gridState.blocks),
      objectPosition: "center",
      hideImage: false,
      reverse: false,
      expandImage: false,
      extraBigTitle: false,
      antetituloColor: "auto",
    };
    setGridState((prevState: GridState) => ({
      ...prevState,
      blocks: [...prevState.blocks, newBlock],
    }));
  };

  const handleUpdateBlockSettings = (block: Block) => {
    setGridState((prevState: any) => {
      const updatedBlocks = prevState.blocks.map((b: Block) =>
        b.uId === block.uId ? block : b
      );
      return { ...prevState, blocks: updatedBlocks };
    });
  };

  const handleOverrideStoryBlockField = (
    blockUid: string,
    fieldName: OverridableField,
    fieldText: string
  ) => {
    setGridState((prevState: any) => {
      const updatedBlocks = prevState.blocks.map((b: any) =>
        b.uId === blockUid ? { ...b, [fieldName]: fieldText } : b
      );
      return { ...prevState, blocks: updatedBlocks };
    });
  };

  const allPostsIdsInStoryBlock =
    getStoryPostsIds(gridState?.blocks || []) || [];

  const value = {
    isCultura: apiEndpoint === "/api/grid-cultura",
    isHomepage: apiEndpoint === "/api/grid",
    canAddCulturaFacebook,
    gridState,
    isSaving,
    hasUnsavedChanges,
    saveError,
    showToast,
    allPostsIdsInStoryBlock,
    setShowToast,
    handleLayoutChange,
    handleDeleteBlock,
    handleSave,
    handleCreateCategoryBlock,
    handleUpdateBlockSettings,
    handleCreateStaticBlock,
    handleCreateStoryBlock,
    handleCreateHistoriaBlock,
    handleClearLayout,
    handleOverrideStoryBlockField,
    handleResetChanges,
  };

  return (
    <GridContext.Provider value={value}>
      {loadError && (
        <p role="alert" className="bg-red-50 p-4 text-red-900">
          Não foi possível abrir a grelha guardada. Recarregue a página antes de editar.
        </p>
      )}
      {conflict && saveError && (
        <p role="alert" className="bg-amber-100 p-4 text-amber-950">
          A grelha mudou desde que abriu o editor. Abra a versão actual noutro separador
          e confira as alterações antes de voltar a guardar.
        </p>
      )}
      {children}
    </GridContext.Provider>
  );
}

// Helper hook for using the context
export function useGrid() {
  const context = useContext(GridContext);
  if (context === undefined) {
    throw new Error("useGrid must be used within a GridProvider");
  }
  return context;
}

// Helper functions
const sortAndNormalizeBlocks = (blocks: any[]) => {
  return blocks
    .slice()
    .sort((a, b) => a.uId.localeCompare(b.uId))
    .map((block) => ({
      ...block,
      gridPosition: {
        x: Number(block.gridPosition.x),
        y: Number(block.gridPosition.y),
        width: Number(block.gridPosition.width),
        height: Number(block.gridPosition.height),
      },
    }));
};

const getPostsPerPageForBlockArea = (height: number, width: number): number => {
  const isLandscape = width * 1.5 > height;
  if (isLandscape) {
    return Math.floor(width / 2);
  }
  return Math.floor(height / 1.5);
};

const didBlockSizeChange = (block: Block, layoutItem: RGL.Layout) => {
  const blockSizeChanged =
    block.gridPosition.width !== layoutItem.w ||
    block.gridPosition.height !== layoutItem.h;
  if (blockSizeChanged) {
    console.log(block.blockType, "block size changed");
  }
  return blockSizeChanged;
};
