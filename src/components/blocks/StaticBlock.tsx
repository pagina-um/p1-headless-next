import { MemoryCard } from "../memoria/MemoryCard";
import { ShopPromoBlock } from "./ShopPromoBlock";
import { isShopPromoType } from "@/config/shopPromos";
import { CulturaFacebook } from "./CulturaFacebook";
import { CulturaSupplement } from "./CulturaSupplement";
import { VideoGridCard } from "../video/VideoEditor";
import React from "react";
import { RevistaPreview } from "../revistas/RevistaPreview";
import { Layout, Mail, Mic, Tag } from "lucide-react";
import { StaticBlock as StaticBlockType } from "../../types";
import { STATIC_BLOCKS } from "../../constants/blocks";
import { PodcastBlock } from "./PodcastBlock";
import { DonationBlock } from "./DonationBlock";
import { PostHeader } from "../post/PostHeader";
import { CategoryBlockHeader } from "./CategoryBlockHeader";
import { EditableText } from "../ui/EditableText";
import { AccountsCounterBlock } from "./AccountsCounterBlock";
import { BookPresaleBlock } from "./BookPresaleBlock";
import { BookPresalePrimadoBlock } from "./BookPresalePrimadoBlock";
import { BookPresaleValoresBlock } from "./BookPresaleValoresBlock";
import { ProjectoCard } from "../projectos/ProjectoCard";
import { DESTAQUES } from "../../config/destaques";
import { getProjecto } from "../../projectos/registry";

interface StaticBlockProps {
  block: StaticBlockType;
  isAdmin: boolean;
}

export function StaticBlock({ block, isAdmin }: StaticBlockProps) {
  const isNewsletterBlock = block.type === "newsletter";
  const isPodcastBlock = block.type === "podcast";
  const isDivider = block.type === "divider";
  const isDonationBlock = block.type === "donation";
  const isAccountsCounter = block.type === "accountsCounter";
  const isBookPresale = block.type === "bookPresale";
  const isBookPresalePrimado = block.type === "bookPresalePrimado";
  const isBookPresaleValores = block.type === "bookPresaleValores";
  const isCulturaBanner = block.type === "culturaBanner";
  const isProjecto = block.type === "projecto";
  const isHistorias = block.type === "historias";

  const gridStyles = {
    gridColumn: `span ${block.gridPosition?.width || 1}`,
    gridRow: `span ${block.gridPosition?.height || 1}`,
  };

  if (isShopPromoType(block.type)) {
    return <ShopPromoBlock type={block.type} isAdmin={isAdmin} />;
  }

  if (block.type === "videoDestaque") {
    return isAdmin ? <VideoGridCard block={block} /> : null;
  }

  if (block.type === "revistaCultura") {
    return <RevistaPreview cultura />;
  }

  if (block.type === "revistaSemanal") {
    return <RevistaPreview />;
  }

  if (isDivider) {
    return (
      <div className="flex items-end gap-1 border-b-primary-dark border-b max-sm:pl-3">
        <h2 className="font-serif text-3xl font-bold text-primary-dark ">
          {isAdmin ? (
            <EditableText
              blockUid={block.uId}
              fieldName="title"
              originalText={block.title}
            />
          ) : (
            block.title
          )}
        </h2>
      </div>
    );
  }

  if (isNewsletterBlock) {
    return (
      <div
        className="h-full p-8 bg-primary  shadow-sm block-content"
        style={gridStyles}
      >
        <div className="flex flex-col items-center text-center text-white h-full justify-center">
          <Mail className="w-12 h-12 mb-4" />
          <h2 className="font-serif text-2xl font-bold mb-2">
            Subscreva a nossa newsletter
          </h2>
          <p className="mb-6 text-white/90">
            Antecipe as notícias que vão sair no P1.
          </p>
          <a
            href="https://pagina-um.kit.com/53291313d7"
            className="px-6 py-3 bg-white text-primary font-semibold  hover:bg-gray-100 transition-colors select-text"
          >
            Subscrever
          </a>
        </div>
      </div>
    );
  }

  if (isPodcastBlock) {
    return (
      <div
        className="lg:h-full p-6 bg-stone-400 shadow-sm border border-gray-100 block-content rounded-md"
        style={gridStyles}
      >
        <PodcastBlock />
      </div>
    );
  }

  if (isDonationBlock) {
    return <DonationBlock block={block} />;
  }

  if (isAccountsCounter) {
    return (
      <div
        className="h-full p-4 bg-primary  shadow-sm block-content lg:rounded-md"
        style={gridStyles}
      >
        <AccountsCounterBlock />
      </div>
    );
  }

  if (isBookPresale) {
    return (
      <div
        className="h-full p-4  block-content lg:rounded-md"
        style={gridStyles}
      >
        <BookPresaleBlock />
      </div>
    );
  }

  if (isBookPresalePrimado) {
    return (
      <div
        className="h-full p-4  block-content lg:rounded-md"
        style={gridStyles}
      >
        <BookPresalePrimadoBlock />
      </div>
    );
  }

  if (isBookPresaleValores) {
    return (
      <div
        className="h-full p-4  block-content lg:rounded-md"
        style={gridStyles}
      >
        <BookPresaleValoresBlock />
      </div>
    );
  }

  if (isHistorias) {
    // Preview for the admin grid; the real list is HistoriasBlock.server.
    return (
      <div
        className="h-full rounded-md border border-gray-200 bg-white p-4 shadow-sm block-content"
        style={gridStyles}
      >
        <p className="text-[10px] font-semibold uppercase tracking-wider text-primary-dark">
          Histórias
        </p>
        <p className="mt-1 text-xs italic text-stone-600">
          As 4 histórias mais recentes escritas no repositório (pré-visualização)
        </p>
      </div>
    );
  }

  if (isProjecto) {
    return (
      <div className="h-full block-content" style={gridStyles}>
        <ProjectoCard
          projecto={getProjecto(DESTAQUES.blocoHomepage.projecto)}
          variant="block"
        />
      </div>
    );
  }

  if (block.type === "memoriaVertical" || block.type === "memoriaHorizontal") {
    return <MemoryCard horizontal={block.type === "memoriaHorizontal"} slot={block.uId} admin={isAdmin} />;
  }

  if (block.type === "culturaFacebook") {
    return <CulturaFacebook isAdmin={isAdmin} compact={block.gridPosition.height === 1} />;
  }

  if (isCulturaBanner) {
    return <CulturaSupplement isAdmin={isAdmin} compact={block.gridPosition.height === 1} />;
  }
}
