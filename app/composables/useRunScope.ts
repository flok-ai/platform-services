import { storeToRefs } from 'pinia'
import { useProjectsStore } from '~/stores/projects.store'

function paramOf(value: string | string[] | undefined) {
  return typeof value === 'string' ? value.toLowerCase() : undefined
}

/**
 * Read which runs the current URL selects: all runs (`/runs`), one project's (`/{projectSlug}/runs`) or one repository's (`/{projectSlug}/{repoSlug}/runs`).
 *
 * The page or component that calls this still owns loading the project list.
 * @returns The lowercased `projectSlug` and `repoSlug` params when present, the `level` they imply, the matching `project` and `repository` once the project list is loaded, and `notFound` once the list is loaded without a slug the URL names. A repository outside the named project counts as not found.
 */
export function useRunScope() {
  const route = useRoute()
  const projectsStore = useProjectsStore()
  const { allProjects } = storeToRefs(projectsStore)
  const projectSlug = computed(() => paramOf(route.params.projectSlug))
  const repoSlug = computed(() => paramOf(route.params.repoSlug))
  const level = computed(() => repoSlug.value ? 'repository' : projectSlug.value ? 'project' : 'all')
  const project = computed(() => projectSlug.value ? projectsStore.getProjectBySlug(projectSlug.value) : undefined)
  const repository = computed(() => repoSlug.value ? project.value?.repositories.find(item => item.slug === repoSlug.value) : undefined)
  const notFound = computed(() => allProjects.value !== null
    && ((projectSlug.value !== undefined && !project.value) || (repoSlug.value !== undefined && !repository.value)))
  return {
    projectSlug,
    repoSlug,
    level,
    project,
    repository,
    notFound,
  }
}
