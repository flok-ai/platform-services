import { ALL_PROJECTS_SLUG } from '#shared/utils/zod-schemas/project-read.schema'
import { storeToRefs } from 'pinia'
import { useProjectsStore } from '~/stores/projects.store'

/**
 * Read the project the current URL selects from the `projectSlug` route param.
 *
 * The page or component that calls this still owns loading the project list.
 * @returns `slug` as the lowercased param, `isAll` for the all-projects view, `project` once the list is loaded and has it, and `notFound` once the list is loaded without it.
 */
export function useProjectScope() {
  const route = useRoute()
  const projectsStore = useProjectsStore()
  const { allProjects } = storeToRefs(projectsStore)
  const slug = computed(() => String(route.params.projectSlug).toLowerCase())
  const isAll = computed(() => slug.value === ALL_PROJECTS_SLUG)
  const project = computed(() => projectsStore.getProjectBySlug(slug.value))
  const notFound = computed(() => !isAll.value && allProjects.value !== null && !project.value)
  return {
    slug,
    isAll,
    project,
    notFound,
  }
}
