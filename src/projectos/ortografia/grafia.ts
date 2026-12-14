import forms from "./formas.json";

// Match whole words. Keep addresses, paths, codes and numeric values intact.
const dictionary: Record<string, string> = forms;
const token =
  /(?:https?:\/\/|www\.)[^\s<>]+|[\w.+-]+@[\w.-]+|[\wÀ-ÿ-]+(?:\.[a-zA-Z]{2,})(?:\/[^\s<>]*)?|[\wÀ-ÿ]+/g;
export function tradicional(text: string): string {
  if (!text || !/[a-zÀ-ÿ]/i.test(text)) return text;
  return text
    .replace(
      /\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\.(?=\s|$)/g,
      (s) => s[0].toUpperCase() + s.slice(1)
    )
    .replace(token, (word: string) => {
      const key = word.toLowerCase();
      if (!Object.hasOwn(dictionary, key)) return word;
      const value = dictionary[key];
      if (word === key) return value;
      if (word === word.toUpperCase()) return value.toUpperCase();
      if (word.slice(1) !== key.slice(1)) return word;
      return value.charAt(0).toUpperCase() + value.slice(1);
    });
}
