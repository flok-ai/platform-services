import { useProjectsStore } from '~/stores/projects.store'
import { useRunsStore } from '~/stores/runs.store'

/**
 * Load and describe the run list the current URL selects, for `RunsView`.
 *
 * Fetches the project list, which resolves slugs to IDs, and then the runs for the scope. A scope
 * change in the URL fetches the new scope. Cached data is reused by the store.
 * @returns `props` to bind to `RunsView`, and `retry` for its `retry` event.
 */
export async function useRunsView() {
  const projectsStore = useProjectsStore()
  const runsStore = useRunsStore()
  const {
    projectSlug, repoSlug, level, project, repository, notFound,
  } = useRunScope()

  const runs = computed(() => {
    if (level.value === 'all') {
      return runsStore.allRuns
    }
    if (level.value === 'project') {
      return project.value && runsStore.getRunsByProjectId(project.value.id)
    }
    return repository.value && runsStore.getRunsByRepositoryId(repository.value.id)
  })
  const isLoading = computed(() => {
    if (level.value === 'all') {
      return runsStore.isLoading
    }
    if (level.value === 'project') {
      return project.value !== undefined && runsStore.isProjectRunsLoading(project.value.id)
    }
    return repository.value !== undefined && runsStore.isRepositoryRunsLoading(repository.value.id)
  })
  const hasError = computed(() => {
    if (level.value === 'all') {
      return runsStore.hasError
    }
    if (level.value === 'project') {
      return project.value !== undefined && runsStore.getProjectRunsError(project.value.id) === 'failed'
    }
    return repository.value !== undefined && runsStore.getRepositoryRunsError(repository.value.id) === 'failed'
  })

  function fetchRuns(force = false) {
    if (level.value === 'all') {
      return runsStore.fetchRuns(force)
    }
    if (level.value === 'project') {
      return project.value && runsStore.fetchRunsByProjectId(project.value.id, force)
    }
    return repository.value && runsStore.fetchRunsByRepositoryId(repository.value.id, force)
  }

  const heading = computed(() => {
    if (notFound.value) {
      return 'Not found'
    }
    if (level.value === 'all') {
      return 'All runs'
    }
    const name = level.value === 'project' ? project.value?.name : repository.value?.fullName
    return name ? `${name} runs` : 'Runs'
  })
  const emptyText = computed(() => ({
    all: 'No runs recorded yet.',
    project: 'No runs for this project.',
    repository: 'No runs for this repository.',
  })[level.value])

  await callOnce('projects:list', projectsStore.fetchProjects, { mode: 'navigation' })
  await callOnce(`runs:scope:${projectSlug.value ?? ''}/${repoSlug.value ?? ''}`, fetchRuns, { mode: 'navigation' })
  watch([
    projectSlug,
    repoSlug,
    project,
    repository,
  ], () => fetchRuns())

  return {
    props: computed(() => ({
      heading: heading.value,
      notFound: notFound.value,
      runs: runs.value,
      loading: isLoading.value,
      hasError: hasError.value,
      emptyText: emptyText.value,
      hideProject: level.value !== 'all',
      hideRepository: level.value === 'repository',
    })),
    retry: () => fetchRuns(true),
  }
}
