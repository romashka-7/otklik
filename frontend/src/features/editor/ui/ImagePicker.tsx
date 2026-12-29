import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import type { Asset, AssetsCustomData } from 'grapesjs'
import clsx from 'clsx'
import { CloseIcon, ImageIcon } from '@/shared/assets/icons'
import { Button } from '@/shared/ui/buttons/blue-button'
import { InputLabel } from '@/shared/ui/fields/input-label'
import { Modal } from '@/shared/ui/modal'
import styles from './ImagePicker.module.css'

function getAssetName(asset: Asset) {
  const name = asset.get('name')
  if (typeof name === 'string' && name) return name
  const src = String(asset.getSrc())
  return src.startsWith('data:') ? 'Изображение' : String(asset.getFilename() || 'Изображение')
}

export function ImagePicker({ picker }: { picker: AssetsCustomData }) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const readerRef = useRef<FileReader | null>(null)
  const titleId = useId()
  const urlId = useId()
  const [url, setUrl] = useState('')
  const [urlError, setUrlError] = useState('')
  const [fileError, setFileError] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const [isReading, setIsReading] = useState(false)
  const [assets, setAssets] = useState(() => picker.assets.filter((asset) => asset.getType() === 'image'))

  useEffect(() => () => readerRef.current?.abort(), [])

  function selectAsset(asset: Asset) {
    readerRef.current?.abort()
    picker.select(asset, true)
    if (picker.am.isOpen()) picker.close()
  }

  function selectSource(src: string, name?: string) {
    const asset = picker.am.get(src) ?? picker.am.add({ type: 'image', src, name })
    selectAsset(asset)
  }

  function selectFile(file?: File) {
    if (!file) return
    readerRef.current?.abort()

    if (!file.type.startsWith('image/')) {
      setFileError('Выберите файл изображения.')
      setIsReading(false)
      return
    }

    setFileError('')
    setIsReading(true)
    const reader = new FileReader()
    readerRef.current = reader
    reader.onload = () => {
      if (typeof reader.result === 'string') selectSource(reader.result, file.name)
    }
    reader.onerror = () => {
      setFileError('Не удалось прочитать файл. Попробуйте выбрать его снова.')
      setIsReading(false)
    }
    reader.readAsDataURL(file)
  }

  function submitUrl(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const address = URL.parse(url.trim())
    if (!address || !['http:', 'https:'].includes(address.protocol)) {
      setUrlError('Введите полную ссылку, начинающуюся с https:// или http://.')
      return
    }
    selectSource(address.href)
  }

  return (
    <Modal className={styles.content} labelledBy={titleId} onClose={picker.close}>
      <div className={styles.header}>
        <Modal.Header title="Выбор изображения" description="Добавьте картинку в письмо" titleId={titleId} />
        <Button type="plain" className={styles.iconButton} onClick={picker.close} aria-label="Закрыть">
          <CloseIcon aria-hidden="true" />
        </Button>
      </div>

      <Modal.Body>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            selectFile(event.currentTarget.files?.[0])
            event.currentTarget.value = ''
          }}
        />
        <div className={styles.source}>
          <Button
            type="plain"
            className={clsx(styles.dropzone, isDragging && styles.dragging)}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault()
              event.dataTransfer.dropEffect = 'copy'
              setIsDragging(true)
            }}
            onDragLeave={(event) => {
              if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
              setIsDragging(false)
            }}
            onDrop={(event) => {
              event.preventDefault()
              setIsDragging(false)
              selectFile(event.dataTransfer.files[0])
            }}
            aria-busy={isReading}
          >
            <span className={styles.imageIcon}><ImageIcon aria-hidden="true" /></span>
            <span className={styles.dropTitle}>{isReading ? 'Читаем файл…' : 'Выбрать файл'}</span>
            <span className={styles.hint}>или перетащите его сюда</span>
          </Button>
          {fileError && <p className={styles.error} role="alert">{fileError}</p>}
        </div>

        <form className={styles.source} onSubmit={submitUrl}>
          <label className={styles.label} htmlFor={urlId}>Ссылка на изображение</label>
          <div className={styles.urlRow}>
            <InputLabel
              id={urlId}
              type="Input"
              fullWidth
              placeholder="https://example.com/photo.jpg"
              inputMode="url"
              value={url}
              error={urlError}
              aria-describedby={urlError ? undefined : `${urlId}-hint`}
              onChange={(event) => {
                setUrl(event.currentTarget.value)
                setUrlError('')
              }}
            />
            <Button type="primary" htmlType="submit" size="S" className={styles.submit} label="Вставить" />
          </div>
          {!urlError && (
            <p className={styles.hint} id={`${urlId}-hint`}>
              Для рассылки используйте публичную ссылку на картинку.
            </p>
          )}
        </form>

        {assets.length > 0 && (
          <section className={styles.gallery} aria-label="Добавленные изображения">
            <h3 className={styles.label}>Добавленные изображения</h3>
            <ul className={styles.assets}>
              {assets.map((asset) => {
                const name = getAssetName(asset)
                return (
                  <li className={styles.asset} key={asset.cid}>
                    <Button type="plain" className={styles.thumbnail} title={name} onClick={() => selectAsset(asset)}>
                      <img src={String(asset.getSrc())} alt="" loading="lazy" />
                      <span>{name}</span>
                    </Button>
                    <Button
                      type="plain"
                      className={clsx(styles.iconButton, styles.remove)}
                      aria-label={`Убрать из списка: ${name}`}
                      onClick={() => {
                        picker.remove(asset)
                        setAssets((current) => current.filter((item) => item !== asset))
                      }}
                    >
                      <CloseIcon aria-hidden="true" />
                    </Button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
      </Modal.Body>
    </Modal>
  )
}
