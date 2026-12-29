import {useCityOptions} from "@/entities/recipients";
import {Button} from "@/shared/ui/buttons/blue-button";
import {Select} from "@/shared/ui/fields/select";
import {Skeleton, SkeletonGroup} from "@/shared/ui/skeleton";
import styles from './SelectRecipients.module.css'

interface CitySelectProps {
  projectId: number
  value: string | null
  onChange: (city: string | null) => void
}

const ALL_CITIES = ''

export const CitySelect = ({projectId, value, onChange}: CitySelectProps) => {
  const {data: cities = [], isPending, isError, isFetching, refetch} = useCityOptions(projectId)

  const options = [
    {value: ALL_CITIES, label: 'Все города'},
    ...cities,
    ...(value && !cities.some(c => c.value === value) ? [{value, label: value}] : []),
  ]

  return (
    <div className={styles.cityFilter}>
      <label>
        Город для всех адресатов
        {isPending ? (
          <SkeletonGroup label="Загружаем города…">
            <Skeleton variant="rect" width="100%" height={44} />
          </SkeletonGroup>
        ) : (
          <Select
            options={options}
            value={value ?? ALL_CITIES}
            onChange={(e) => onChange(e.target.value || null)}
          />
        )}
      </label>
      {isError && (
        <Button
          type="secondary"
          size="S"
          label="Повторить загрузку городов"
          onClick={() => void refetch()}
          disabled={isFetching}
        />
      )}
    </div>
  )
}
