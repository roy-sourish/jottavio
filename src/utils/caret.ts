// Range.toString() skips <br>, which would put every position after a soft line
// break off by one, so count it as the "\n" that innerText reports.
const textLength = (node: Node): number => {
  if (node.nodeName === "BR") return 1;
  if (node.nodeType === Node.TEXT_NODE) return node.textContent?.length ?? 0;

  let length = 0;
  node.childNodes.forEach((child) => {
    length += textLength(child);
  });
  return length;
};

/**
 * How many characters of `el` sit before the caret, or null if the caret isn't
 * in `el`. Usable as an index into block.content only because blocks render
 * with white-space: pre-wrap, which keeps the two 1:1.
 */
export const getCaretOffset = (el: HTMLElement): number | null => {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return null;

  const caret = selection.getRangeAt(0);
  if (!el.contains(caret.startContainer)) return null;

  const beforeCaret = document.createRange();
  beforeCaret.setStart(el, 0);
  beforeCaret.setEnd(caret.startContainer, caret.startOffset);
  return textLength(beforeCaret.cloneContents());
};
