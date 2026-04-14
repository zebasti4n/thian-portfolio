import { supabaseAdmin } from './supabase';

// Clean Supabase-only database implementation
// Simplified to remove PostgreSQL pool conflicts that were causing server crashes

// Supabase client query function
export async function querySupabase<T = any>(
  table: string,
  options?: {
    select?: string;
    filter?: Record<string, any>;
    order?: { column: string; ascending?: boolean };
    limit?: number;
  }
): Promise<T[]> {
  try {
    let query = supabaseAdmin.from(table).select(options?.select || '*');
    
    if (options?.filter) {
      Object.entries(options.filter).forEach(([key, value]) => {
        query = query.eq(key, value);
      });
    }
    
    if (options?.order) {
      query = query.order(options.order.column, { 
        ascending: options.order.ascending ?? true 
      });
    }
    
    if (options?.limit) {
      query = query.limit(options.limit);
    }
    
    const { data, error } = await query;
    
    if (error) {
      console.error('Supabase query error:', error);
      throw error;
    }
    
    return data as T[];
  } catch (error) {
    console.error('Supabase query error:', error);
    throw error;
  }
}

// Helper function to test database connection
export async function testConnection(): Promise<boolean> {
  try {
    const result = await querySupabase('companies', { limit: 1 });
    console.log('Database connection successful');
    return true;
  } catch (error) {
    console.error('Database connection failed:', error);
    return false;
  }
}

// Export supabaseAdmin for direct use in API routes
export { supabaseAdmin as db };