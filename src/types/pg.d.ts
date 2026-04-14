// src/types/pg.d.ts
declare module 'pg' {
  export interface QueryResult<R = any> {
    rows: R[]
  }

  export class Pool {
    constructor(config: any)
    query<R = any>(text: string, params?: any[]): Promise<QueryResult<R>>
    on(event: 'connect' | 'error', cb: (...args: any[]) => void): void
  }
}
