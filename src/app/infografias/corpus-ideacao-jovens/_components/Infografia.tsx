import Explorer from "./Explorer.client";
import type { View } from "../modelo";
import annual from "../data/series.json";

export default function Infografia({ view }: { view: View }) {
  return <Explorer view={view} annual={annual} />;
}
export function forView(view: View) {
  return function Figure() {
    return <Infografia view={view} />;
  };
}
