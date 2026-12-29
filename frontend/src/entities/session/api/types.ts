export type UserRole = 'ADMIN' | 'MANAGER'

export type User = {
  id: number;
  login: string;
  role: UserRole;
}

export type LoginRequest = {
  login: string;
  password: string;
}

export type LoginResponse = {
  accessToken: string,
  tokenType: string,
  expiresIn: number,
  user: User
}