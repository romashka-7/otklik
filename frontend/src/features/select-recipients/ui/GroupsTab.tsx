import tabStyles from './Tabs.module.css'
import {type Dispatch, useState} from "react";
import {type Group, GroupList, type RecipientSelection, type SelectionAction} from "@/entities/recipients";
import {Button} from "@/shared/ui/buttons/blue-button";
import {PlusIcon} from "@/shared/assets/icons";
import {SearchField} from "@/shared/ui/fields/search-field";
import {useDebouncedValue} from "@/shared/lib/use-debounce";
import {usePageFor} from "../model/usePageFor";
import {CreateGroupModal} from "./CreateGroupModal";
import {DeleteGroupModal} from "./DeleteGroupModal";

interface GroupsTabProps {
  projectId: number
  selection: RecipientSelection
  dispatch: Dispatch<SelectionAction>
  onItemsLoaded: (items: Group[]) => void
}

export const GroupsTab = ({projectId, selection, dispatch, onItemsLoaded}: GroupsTabProps) => {
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search).trim()
  const [page, setPage] = usePageFor(debouncedSearch)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Group | null>(null)

  return (
    <div className={tabStyles.tab}>
      <div className={tabStyles.filtersRow}>
        <div className={tabStyles.filters}>
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Поиск группы"
          />
        </div>
        <Button
          type="secondary"
          size="M"
          icon={<PlusIcon/>}
          label="Создать группу"
          onClick={() => setIsCreateOpen(true)}
        />
      </div>

      <GroupList
        projectId={projectId}
        search={debouncedSearch}
        page={page}
        onPageChange={setPage}
        selectedIds={selection.groupIds}
        onToggle={(id) => dispatch({type: 'toggle', key: 'groupIds', id})}
        onItemsLoaded={onItemsLoaded}
        onDelete={(group) => setDeleteTarget(group)}
      />

      {isCreateOpen && (
        <CreateGroupModal
          projectId={projectId}
          onClose={() => setIsCreateOpen(false)}
          onCreated={(group) => {
            onItemsLoaded([group])
            if (!selection.groupIds.includes(group.id)) {
              dispatch({type: 'toggle', key: 'groupIds', id: group.id})
            }
          }}
        />
      )}

      {deleteTarget && (
        <DeleteGroupModal
          projectId={projectId}
          group={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDeleted={(groupId) => {
            if (selection.groupIds.includes(groupId)) {
              dispatch({type: 'toggle', key: 'groupIds', id: groupId})
            }
          }}
        />
      )}
    </div>
  )
}
