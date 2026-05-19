import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://bdciuaimbihggynwriqe.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJkY2l1YWltYmloZ2d5bndyaXFlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg1NTI0MjEsImV4cCI6MjA5NDEyODQyMX0.1W-8N0SAk_0ItGwmHZkoc6pOjugyZ9HtlRhjiIQknRg';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
