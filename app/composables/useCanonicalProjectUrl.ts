import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'
import { useProjectsStore } from '~/stores/projects.store'

/**
 * Keep a run's URL under the project that currently owns it.
 *
 * A repository can move to another project, so `/projects/flok/runs/{id}` can name
 * a project the run no longer belongs to. The all-projects URL never mismatches.
 * @param run - The run shown by the page, once loaded.
 * @returns A function that replaces the URL's project slug with the run's current one and returns the navigation, or does nothing when the URL is already right or the data is not loaded yet.
 */
export function useCanonicalProjectUrl(run: Ref<RunDetail | undefined>) {
  const route = useRoute()
  const projectsStore = useProjectsStore()
  const { slug, project } = useProjectScope()

  return function redirectToCanonical() {
    if (!run.value || !project.value || run.value.projectId === project.value.id) {
      return
    }
    const current = projectsStore.getProjectById(run.value.projectId)
    if (!current) {
      return
    }
    return navigateTo(route.fullPath.replace(`/projects/${slug.value}/`, `/projects/${current.slug}/`), { replace: true })
  }
}
