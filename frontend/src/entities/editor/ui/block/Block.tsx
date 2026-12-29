import styles from './Block.module.css'
import type {DragEventHandler, ReactNode} from "react";
import { Button } from '@/shared/ui/buttons/blue-button'

import { ButtonIcon, ColumnsIcon, ImageIcon, LinkIcon, MinusIcon, TypeIcon, HeadingH1Icon, HeadingH2Icon, HeadingH3Icon, HeadingIcon } from "@/shared/assets/icons";

interface BlockProps {
  id: string;
  label: string
  onDragStart: DragEventHandler<HTMLButtonElement>,
  onDragEnd: () => void
}

const icons: Partial<Record<string, {name: string, element: ReactNode}>> = {
  text: {name: 'Текст', element: <TypeIcon className={styles.icon}/>},
  image: {name: 'Картинка', element: <ImageIcon className={styles.icon}/>},
  button: {name: 'Кнопка', element: <ButtonIcon className={styles.icon}/>},
  link: {name: 'Ссылка', element: <LinkIcon className={styles.icon}/>},
  divider: {name: 'Разделитель', element: <MinusIcon className={styles.icon}/>},
  sect50: {name: 'Две колонки', element: <ColumnsIcon className={styles.icon}/>},
  heading: {name: 'Заголовок', element: <HeadingIcon className={styles.icon}/>},
  heading1: {name: 'Заголовок H1', element: <HeadingH1Icon className={styles.icon}/>},
  heading2: {name: 'Заголовок H2', element: <HeadingH2Icon className={styles.icon}/>},
  heading3: {name: 'Заголовок H3', element: <HeadingH3Icon className={styles.icon}/>},
}

export const Block = ({id, label, onDragStart, onDragEnd}: BlockProps) => {
  const icon = icons[id]

  return (
    <Button
      type="plain"
      className={styles.block}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      {icon?.element}
      {icon?.name ?? label}
    </Button>
  )
}
