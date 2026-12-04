import { Element, Text, type HTMLReactParserOptions } from "html-react-parser";
import { createElement } from "react";
import { parserOptions } from "@/utils/wpParsing";
import { IdpGraphic, type Graphic } from "./IdpGraphic";

// WordPress attachment filenames as published on 4 December. A reporter can
// move, remove or replace a figure in WordPress without leaving a stale chart.
const attachments = new Map<string, Graphic>([
  ["XDrj0Ieo", "method"],
  ["G3JzaZmU", "national-top"],
  ["NtaU4BSK", "national-bottom"],
  ["wCbT8Cq0", "parties"],
  ["y3tpRANX", "PSD-top"],
  ["Liz0DTP7", "PSD-bottom"],
  ["XCHpnQPI", "CH-top"],
  ["GtHCWwE3", "CH-bottom"],
  ["qqjmrbn2", "PS-top"],
  ["mBEIVzN8", "PS-bottom"],
  ["g6qsBeVm", "bureau"],
]);

function attachment(src = "") {
  const match =
    /\/2026\/12\/([a-zA-Z0-9]+)-image(?:-scaled)?(?:-\d+x\d+)?\.png(?:[?#].*)?$/.exec(
      src
    );
  return match && attachments.get(match[1]);
}

// Only replace the media inside an editorial figure. WordPress still renders
// the figure, its caption, any neighbouring photographs and all article text.
function imageGraphic(node: Element): Graphic | undefined {
  if (node.name === "img") return attachment(node.attribs.src) || undefined;
  if (node.name === "picture") {
    const image = node.children.find(
      (child) => child instanceof Element && child.name === "img"
    );
    if (image instanceof Element) return imageGraphic(image);
  }
  if (node.name === "a") {
    const target = attachment(node.attribs.href);
    const contents = node.children.filter(
      (child) => !(child instanceof Text && !child.data.trim())
    );
    if (
      target &&
      contents.length === 1 &&
      contents[0] instanceof Element &&
      imageGraphic(contents[0]) === target
    )
      return target;
  }
}

export const idpImageOptions: HTMLReactParserOptions = {
  replace(node, index) {
    if (
      node instanceof Element &&
      node.parent instanceof Element &&
      node.parent.name === "figure"
    ) {
      const graphic = imageGraphic(node);
      if (graphic) return createElement(IdpGraphic, { graphic });
    }
    return parserOptions.replace?.(node, index);
  },
};
