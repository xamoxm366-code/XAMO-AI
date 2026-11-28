export function speechText(text: string) {
  return text
    .replace(/[*#`]/g, "")
    // Use one phonetic word, including when the model spells the name out.
    .replace(
      /(?<![\p{L}\p{N}_])(?:xamo|x[ \t.\-]+a[ \t.\-]+m[ \t.\-]+o)(?![\p{L}\p{N}_])/giu,
      "Zahmo",
    );
}
