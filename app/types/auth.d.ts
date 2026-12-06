import '#auth-utils'

declare module '#auth-utils' {
  interface User {
    id: string
    username: string
    displayName: string | null
    avatarUrl: string | null
  }
}
