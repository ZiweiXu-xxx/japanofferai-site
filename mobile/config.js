// Public browser credentials from existing auth-config.js; never use a service-role key.
export const SUPABASE_URL="https://ojpoegtnksfumvepxdpj.supabase.co";
export const SUPABASE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9qcG9lZ3Rua3NmdW12ZXB4ZHBqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkwMzk2MDcsImV4cCI6MjA5NDYxNTYwN30.4uMgWfOjZ8kbdtILT1uRD3DFPkL2Wd8OwBPhaRpRhQU";
// Optional deployment-specific base for internal QA builds; set only to a trusted VION HTTPS deployment.
const configured=process.env.EXPO_PUBLIC_VION_API_BASE;
export const BASE=configured&&/^https:\/\/[a-z0-9.-]+$/i.test(configured)?configured:'https://www.japanofferai.com';
