import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import migrations from '../../drizzle/migrations';
import { db } from '../db';
import { useEffect } from 'react';

export function useAppMigrations() {
  const { success, error } = useMigrations(db, migrations);

  useEffect(() => {
    if (error) {
      console.error('Migration error:', error);
    }
  }, [error]);

  return { success, error };
}