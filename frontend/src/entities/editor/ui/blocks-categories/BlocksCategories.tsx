import styles from './BlocksCategories.module.css'
import type {Block as GrapesBlock, BlocksCustomData} from "grapesjs";
import {Block} from "@/entities/editor/ui/block";

interface BlocksCategoriesProps {
  blocks: BlocksCustomData | null
}

const groupByCategory = (blocks: GrapesBlock[]) => {
  const groups = new Map<string, GrapesBlock[]>()
  for (const block of blocks) {
    const category = block.getCategoryLabel()
    groups.set(category, [...(groups.get(category) ?? []), block])
  }
  return [...groups]
}

export const BlocksCategories = ({blocks}: BlocksCategoriesProps) => {
  if (!blocks) return null

  return (
    <div className={styles.mainContainer}>
      {groupByCategory(blocks.blocks).map(([category, categoryBlocks]) => (
        <div key={category} className={styles.container}>
          {category && <p className={styles.subtitle}>{category}</p>}
          <div className={styles.blockList}>
            {categoryBlocks.map((block) => (
              <Block
                key={block.getId()}
                id={block.getId()}
                label={block.getLabel()}
                onDragStart={(event) => blocks.dragStart(block, event.nativeEvent)}
                onDragEnd={() => blocks.dragStop()}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
