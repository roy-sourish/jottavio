/**
 * Split a block's text where Enter was pressed. `start` and `end` are the
 * selection (equal for a plain caret); selected text is dropped, as if typed over.
 */
export const splitText = (
  content: string,
  start: number,
  end: number,
): { before: string; after: string } => ({
  before: content.slice(0, start),
  after: content.slice(end),
});
