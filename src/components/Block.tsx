import type { Block } from "../types";
import DividerBlock from "./blocks/DividerBlock";
import TextBlock from "./blocks/TextBlock";

interface BlockProps {
  block: Block;
  focusAfterDeleteId: string | null;
  isOnlyBlock: boolean;
}

export default function Block({
  block,
  focusAfterDeleteId,
  isOnlyBlock,
}: BlockProps) {
  switch (block.type) {
    case "paragraph":
    case "heading_1":
    case "heading_2":
    case "heading_3":
    case "quote":
    case "todo":
    case "code":
      return (
        <TextBlock
          block={block}
          focusAfterDeleteId={focusAfterDeleteId}
          isOnlyBlock={isOnlyBlock}
        />
      );

    case "divider":
      return (
        <DividerBlock
          block={block}
          focusAfterDeleteId={focusAfterDeleteId}
          isOnlyBlock={isOnlyBlock}
        />
      );

    default: {
      /* This is a never trick, if a new BlockType to the union and forget 
        to add it to the switch TypeScript will error on this line 
        block.type can't be assigned to never, if there's a case you haven't handled
       */
      const _exhaustiveCheck: never = block.type;
      void _exhaustiveCheck;
      return null;
    }
  }
}
