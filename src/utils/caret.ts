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

const offsetWithin = (
  el: HTMLElement,
  container: Node,
  offset: number,
): number => {
  const before = document.createRange();
  before.setStart(el, 0);
  before.setEnd(container, offset);
  return textLength(before.cloneContents());
};

/**
 * Where the selection starts and ends in `el`, counted in characters (equal for
 * a plain caret), or null if it isn't entirely in `el`. Usable as indexes into
 * block.content only because blocks render with white-space: pre-wrap, which
 * keeps the two 1:1.
 */
export const getSelectionOffsets = (
  el: HTMLElement,
): { start: number; end: number } | null => {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return null;

  const range = selection.getRangeAt(0);
  if (!el.contains(range.startContainer) || !el.contains(range.endContainer)) {
    return null;
  }

  return {
    start: offsetWithin(el, range.startContainer, range.startOffset),
    end: offsetWithin(el, range.endContainer, range.endOffset),
  };
};

/** How many characters of `el` sit before the caret, or null if it isn't in `el`. */
export const getCaretOffset = (el: HTMLElement): number | null =>
  getSelectionOffsets(el)?.start ?? null;

/** The reverse of getCaretOffset: put the caret after `offset` characters. */
export const setCaretOffset = (el: HTMLElement, offset: number): void => {
  const selection = window.getSelection();
  let remaining = offset;

  const placeIn = (parent: Node): boolean => {
    for (const [index, child] of [...parent.childNodes].entries()) {
      if (child.nodeName === "BR") {
        if (remaining === 0) {
          selection?.collapse(parent, index);
          return true;
        }
        remaining -= 1;
      } else if (child.nodeType === Node.TEXT_NODE) {
        const length = child.textContent?.length ?? 0;
        if (remaining <= length) {
          selection?.collapse(child, remaining);
          return true;
        }
        remaining -= length;
      } else if (placeIn(child)) {
        return true;
      }
    }
    return false;
  };

  // Past the last character (or an empty block): the end is the closest place
  if (!placeIn(el)) selection?.collapse(el, el.childNodes.length);
};
