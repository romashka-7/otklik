export const sendersKeys = {
  all: ['senders'],
  byProject: (projectId: number) => [...sendersKeys.all, 'projects', projectId],
}