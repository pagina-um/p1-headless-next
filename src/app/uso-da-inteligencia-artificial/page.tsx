import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";

export const metadata: Metadata = {
  title: "Carta sobre o uso da inteligência artificial | PÁGINA UM",
  description:
    "Os princípios do PÁGINA UM para o uso da inteligência artificial na investigação jornalística, na escrita, nas imagens e no jornalismo de dados.",
  alternates: { canonical: "/uso-da-inteligencia-artificial" },
};

export default function CartaInteligenciaArtificial() {
  return (
    <>
      <Header />
      <main className="max-w-4xl mx-auto">
        <article className="wp-content break-words">
          <h1>Carta sobre o uso da inteligência artificial</h1>
          <p>
            <em>
              Um jornalista pode levar dois anos a conseguir que o Estado lhe
              entregue dez mil documentos. Se, com o auxílio da inteligência
              artificial, descobrir em dez minutos os três que lhe interessam,
              tanto melhor. Cumpre-lhe ler os três. E averiguar se lhe escapou
              um quarto, porventura o único capaz de lhe estragar a notícia.
            </em>
          </p>
          <p>
            O PÁGINA UM considera legítimo o recurso à inteligência artificial
            (IA) na imprensa e usa-a na investigação jornalística. Com a sua
            ajuda, uma pequena redacção como a nossa pode levar a cabo
            investigações que, pelo volume de documentação a examinar, talvez
            nem chegasse a iniciar.
          </p>
          <p>
            Esta Carta aplica-se à redacção e aos colaboradores do PÁGINA UM e
            complementa o{" "}
            <Link href="/estatuto-editorial">Estatuto Editorial</Link>, o{" "}
            <Link href="/codigo-de-principios">Código de Princípios</Link> e o{" "}
            <a href="https://jornalistas.eu/deontologico/codigo-deontologico/">
              Código Deontológico dos Jornalistas
            </a>
            .
          </p>
          <h2>1. A escolha do que se investiga e do que se publica</h2>
          <p>
            Compete aos jornalistas escolher os assuntos, formular as perguntas,
            avaliar as fontes e ouvir os visados. Podem dar instruções a um
            sistema de IA ou treiná-lo para detectar contradições, sugerir
            pistas e procurar elementos que sustentem ou infirmem uma hipótese
            de trabalho.
          </p>
          <p>
            Um programa pode assinalar o último contrato de uma autarquia.
            Descobrir se a notícia está nesse contrato ou nos quinze anteriores
            já é trabalho de jornalista.
          </p>
          <p>
            Nenhuma notícia é publicada sem que um jornalista a verifique e
            aprove. A Direcção responde pelo que o jornal publica.
          </p>
          <h2>2. A pesquisa e a confirmação dos factos</h2>
          <p>
            Admitimos o recurso à IA para pesquisar arquivos, comparar
            documentos, traduzir textos e transcrever entrevistas. Conferimos
            cada citação com o documento ou a gravação original. Se uma palavra
            for inaudível, não a substituímos por uma conjectura.
          </p>
          <p>
            Uma resposta da IA, ainda que outros sistemas a repitam, não
            confirma um facto. Quem cita um acórdão tem de o ler. Quem só leu
            uma notícia sobre esse acórdão cita a notícia e identifica o jornal
            que a publicou.
          </p>
          <h2>3. A escrita e a assinatura</h2>
          <p>
            O jornalista pode recorrer à IA para organizar apontamentos, ensaiar
            títulos, preparar uma primeira versão ou rever um texto. Quem assina
            participa no apuramento dos factos ou na análise que apresenta,
            verifica o conteúdo e decide a redacção final. A mera aprovação de
            um texto gerado por IA não confere autoria.
          </p>
          <p>
            O PÁGINA UM não admite fontes, declarações ou testemunhos
            inventados. Ao retomarmos um trabalho nosso ou alheio, mesmo que o
            reescrevamos, identificamos o autor e a publicação de origem.
          </p>
          <p>
            Na opinião e na crítica, o juízo expresso pertence a quem assina. Um
            crítico pode servir-se da IA para pesquisar a discografia de um
            músico. Não pode pedir-lhe que escreva, em seu nome, a crítica de um
            concerto a que não assistiu.
          </p>
          <h2>4. O jornalismo de dados e o DATAPOLIS</h2>
          <p>
            No <Link href="/datapolis">DATAPOLIS</Link>, recorremos à IA para
            escrever e testar programas, ler tabelas e cruzar registos. A
            redacção define os critérios de análise, confronta os resultados com
            os dados de origem e conserva os elementos necessários para
            reproduzir os cálculos.
          </p>
          <p>
            Antes de contar doentes, importa saber se dois internamentos
            respeitam à mesma pessoa. Antes de atribuir a alguém uma
            participação numa empresa, importa saber se o sócio não será um
            homónimo. Quando os dados não permitem desfazer a dúvida, dizemos o
            que ficou por apurar.
          </p>
          <p>
            Na ficha de cada projecto indicamos as fontes, o método e as
            limitações dos dados. Quando um serviço recorre à IA para responder
            ao leitor, informamo-lo disso antes da consulta. Cada resposta
            remete para a tabela, o gráfico ou o documento que a sustenta.
          </p>
          <h2>5. O sigilo profissional e a vida privada</h2>
          <p>
            Não introduzimos em serviços externos de IA elementos que possam
            revelar a identidade de uma fonte confidencial. Suprimir o nome pode
            não bastar. Uma data, um cargo ou as propriedades de um ficheiro
            podem denunciar quem no-lo entregou. Tratamos em ambiente seguro
            apenas os dados pessoais indispensáveis à investigação.
          </p>
          <h2>6. As imagens, as vozes e os sons</h2>
          <p>
            Quando o recurso à IA não for evidente numa ilustração, sátira,
            reconstituição ou locução, assinalamo-lo na legenda ou logo no
            início do áudio ou do vídeo.
          </p>
          <p>
            Nunca apresentamos uma criação artificial como registo de um
            acontecimento. Não usamos IA para acrescentar ou suprimir pessoas ou
            objectos numa fotografia documental, nem para simular declarações de
            pessoas reais.
          </p>
          <h2>7. A transparência perante os leitores</h2>
          <p>
            A correcção ortográfica e a transcrição de apoio, uma vez conferidas
            pelo jornalista, dispensam menção individual. Quando o recurso à IA
            for relevante para compreender como apurámos os factos ou chegámos
            às conclusões, explicamos, no próprio trabalho ou na ficha
            metodológica, que tarefa lhe confiámos e como verificámos o
            resultado.
          </p>
          <p>
            &quot;Usámos inteligência artificial para agrupar os contratos por
            fornecedor. A redacção conferiu a identidade de cada empresa pelo
            número de identificação fiscal e refez as somas.&quot; Numa
            investigação sobre ajustes directos, por exemplo, esta explicação
            será mais útil ao leitor do que a simples menção ao uso de IA.
          </p>
          <p>
            A Revista Semanal do PÁGINA UM e a edição quinzenal do suplemento
            CULTURA são produzidas por inteligência artificial, segundo
            critérios de paginação e composição gráfica previamente definidos
            pela Direcção, designadamente quanto à hierarquização dos conteúdos,
            à tipografia, à distribuição dos textos e das imagens e à identidade
            visual de cada publicação. A selecção dos conteúdos e a aprovação
            final de cada edição permanecem sob responsabilidade editorial do
            PÁGINA UM.
          </p>
          <h2>8. A responsabilidade pelo erro</h2>
          <p>
            Nos termos da{" "}
            <Link href="/politica-de-correccoes">Política de Correcções</Link>,
            corrigimos os erros sem demora e indicamos o teor, a data e a hora
            das alterações substanciais. O leitor pode escrever para{" "}
            <a href="mailto:geral@paginaum.pt">geral@paginaum.pt</a>, indicando
            o título do trabalho, a data de publicação e a passagem em causa.
          </p>
        </article>
      </main>
      <PostFooter />
    </>
  );
}
