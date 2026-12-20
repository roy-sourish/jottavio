// The block and the menu are separate components, but the block's ARIA
// attributes must name the menu's elements, so both build the ids from here.
export const SLASH_MENU_ID = "slash-menu";

export const slashOptionId = (commandId: string): string =>
  `slash-option-${commandId}`;
