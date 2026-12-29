export interface PaginationParams {
  page?: number
  size?: number
}

export interface PageResponse<T> {
  items: T[]
  page: number
  size: number
  totalElements: number
}
