"use client";
import React, { Suspense, useEffect, useState } from "react";
import {
  Save,
  Loader,
  Trash,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeIcon,
  Send,
} from "lucide-react";
import { EditableGrid } from "../grid/EditableGrid";
import { Toast } from "../ui/Toast";
import { BlocksTabs } from "./BlocksTabs";
import { StoriesList } from "./StoriesList";
import { GRID_COLUMNS } from "@/constants/blocks";
import { useGrid } from "@/components/ui/GridContext";
import { RotateCcw } from "lucide-react";
import Link from "next/link";
import { HistoriasProvider } from "./HistoriasContext";
import type { HistoriaMeta } from "@/historias/meta";

interface AdminPanelProps {
  previewPath?: string;
  sectionLabel?: string;
  /** Only the main admin has the credentials for /admin/x and /admin/facebook. */
  showPromotions?: boolean;
  /** Stories written in the repository, placeable like WordPress posts. */
  historias?: HistoriaMeta[];
}

export function AdminPanel({
  previewPath = "/admin/preview",
  sectionLabel,
  showPromotions = false,
  historias = [],
}: AdminPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const saveDialog = React.useRef<HTMLDialogElement>(null);

  const {
    handleCreateCategoryBlock,
    isHomepage,
    gridState,
    handleCreateStaticBlock,
    handleCreateStoryBlock,
    handleCreateHistoriaBlock,
    handleSave,
    setShowToast,
    showToast,
    saveError,
    isSaving,
    handleClearLayout,
    handleResetChanges,
    hasUnsavedChanges,
  } = useGrid();

  const handleSaveWithConfirmation = () => {
    if (isHomepage) {
      saveDialog.current?.showModal();
      return;
    }
    if (window.confirm("Tem certeza que deseja guardar o layout?")) {
      handleSave();
    }
  };

  const handleClearWithConfirmation = () => {
    if (
      window.confirm(
        "Tem certeza que deseja apagar o layout? Esta ação não pode ser desfeita."
      )
    ) {
      handleClearLayout();
    }
  };

  return (
    <HistoriasProvider value={historias}>
    <div className="space-y-6 relative">
      <div className="bg-white shadow-lg p-6 ">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <button onClick={() => setIsExpanded(!isExpanded)}>
              {!isExpanded ? (
                <ChevronDown className="w-6 h-6" />
              ) : (
                <ChevronUp className="w-6 h-6" />
              )}
            </button>
            Adicionar conteúdo
            {sectionLabel && (
              <span className="ml-2 px-2.5 py-0.5 text-sm font-medium rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                {sectionLabel}
              </span>
            )}
          </h1>
          <div className="flex gap-4">
            <button
              disabled={isSaving}
              className="bg-red-600 text-white px-4 py-2 flex items-center gap-2 hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
              onClick={handleClearWithConfirmation}
            >
              {!isSaving ? (
                <Trash className="w-4 h-4" />
              ) : (
                <Loader className="w-4 h-4 animate-spin" />
              )}
              Apagar Layout
            </button>
            <button
              disabled={isSaving || !hasUnsavedChanges}
              className="bg-gray-600 text-white px-4 py-2 flex items-center gap-2 hover:bg-gray-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
              onClick={handleResetChanges}
            >
              <RotateCcw className="w-4 h-4" />
              Anular Alterações
            </button>
            {showPromotions && (
              <>
                <Link
                  href="/admin/x"
                  className="bg-gray-900 h-10 text-white px-4 py-2 flex items-center gap-2 hover:bg-gray-700 transition-colors"
                >
                  <Send className="w-4 h-4" /> Promover no X
                </Link>
                <Link
                  href="/admin/facebook"
                  className="bg-gray-900 h-10 text-white px-4 py-2 flex items-center gap-2 hover:bg-gray-700 transition-colors"
                >
                  <Send className="w-4 h-4" /> Promover no Facebook
                </Link>
              </>
            )}
            <Link
              href={previewPath}
              className="bg-gray-600 w-40 h-10 text-white px-4 py-2 flex items-center gap-2 hover:bg-gray-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              <Eye className="w-4 h-4" /> Pré-visualizar
            </Link>
            <button
              disabled={isSaving || !hasUnsavedChanges}
              className="bg-blue-600 text-white px-4 py-2 flex items-center gap-2 hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
              onClick={handleSaveWithConfirmation}
            >
              {!isSaving ? (
                <Save className="w-4 h-4" />
              ) : (
                <Loader className="w-4 h-4 animate-spin" />
              )}
              Guardar Layout
            </button>
          </div>
        </div>

        <div
          className="absolute z-10 bg-white shadow-lg p-6 w-full top-20 left-0"
          style={{ display: isExpanded ? "block" : "none" }}
        >
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-6">
              <BlocksTabs
                onCreateCategoryBlock={handleCreateCategoryBlock}
                onCreateStaticBlock={handleCreateStaticBlock}
              />
            </div>

            <StoriesList
              onSelectPost={handleCreateStoryBlock}
              historias={historias}
              onSelectHistoria={handleCreateHistoriaBlock}
            />
          </div>
        </div>
      </div>

      {isHomepage && (
        <dialog
          ref={saveDialog}
          aria-labelledby="front-page-confirm"
          aria-describedby="front-page-description"
          className="m-auto w-[min(92vw,28rem)] rounded-lg bg-white p-6 text-slate-900 shadow-xl backdrop:bg-black/50"
        >
          <h2 id="front-page-confirm" className="text-xl font-bold">
            Publicar a primeira página?
          </h2>
          <p id="front-page-description" className="mt-2 text-sm leading-6">
            A nova disposição dos {gridState?.blocks.length} blocos ficará visível aos leitores.
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button type="button" className="rounded border px-4 py-2"
              onClick={() => saveDialog.current?.close()}>
              Cancelar
            </button>
            <button type="button" className="rounded bg-blue-700 px-4 py-2 font-semibold text-white disabled:bg-gray-400"
              disabled={isSaving || !hasUnsavedChanges}
              onClick={() => {
                saveDialog.current?.close();
                void handleSave();
              }}>
              Guardar e publicar
            </button>
          </div>
        </dialog>
      )}

      {saveError && hasUnsavedChanges && (
        <div role="alert" className="sticky top-2 z-20 border border-red-400 bg-red-50 p-4 text-red-900 shadow">
          <strong>O servidor não confirmou a gravação.</strong>{" "}
          As alterações continuam neste separador. Mantenha-o aberto, sem recarregar
          a página, e volte a clicar em «Guardar Layout» quando o serviço estiver disponível.
        </div>
      )}

      <Suspense fallback={<Loader className="w-8 h-8 animate-spin mx-auto" />}>
        {gridState && <EditableGrid columns={GRID_COLUMNS} />}
      </Suspense>

      <Toast
        show={showToast}
        message="Layout guardado com sucesso!"
        onClose={() => setShowToast(false)}
      />
    </div>
    </HistoriasProvider>
  );
}
