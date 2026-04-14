export interface AuthUser {
  userId: string
  email?: string | null
  name?: string | null
  role?: string | null
  userType?: string | null
  companyId?: string | null
}
