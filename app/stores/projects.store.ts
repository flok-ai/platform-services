import type { Project } from '#shared/utils/zod-schemas/project-read.schema'
import { defineStore } from 'pinia'

const PROJECT_FRESH_MS = 60_000

export const useProjectsStore = defineStore('projects', () => {
  const requestFetch = useRequestFetch()
  const { user } = useUserSession()
  const projects = shallowRef<Project[] | null>(null)
  const loadedAt = ref<number | null>(null)
  const loading = ref(false)
  const failed = ref(false)
  let pending: Promise<void> | undefined

  watch(() => user.value?.id, () => {
    pending = undefined
    projects.value = null
    loadedAt.value = null
    loading.value = false
    failed.value = false
  }, { flush: 'sync' })

  function loadProjects() {
    if (pending) {
      return pending
    }
    if (loadedAt.value !== null && Date.now() - loadedAt.value < PROJECT_FRESH_MS) {
      return
    }

    loading.value = true
    failed.value = false
    const request = requestFetch<Project[]>('/api/projects')
      .then((response) => {
        if (pending === request) {
          projects.value = response
          loadedAt.value = Date.now()
        }
      })
      .catch(() => {
        if (pending === request) {
          failed.value = true
        }
      })
      .finally(() => {
        if (pending === request) {
          loading.value = false
          pending = undefined
        }
      })

    pending = request
    return request
  }

  function getProjectById(projectId: string) {
    return projects.value?.find(project => project.id === projectId)
  }

  return {
    projects,
    getProjectById,
    loadedAt,
    loading,
    failed,
    loadProjects,
  }
})
