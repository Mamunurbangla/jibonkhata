/* ===== Supabase সংযোগ =====
   Supabase ড্যাশবোর্ড > Project Settings > API (বা Data API) থেকে দুটি মান এনে বসান।
   anonKey (publishable key) জনসমক্ষে রাখার জন্যই তৈরি; ডেটা সুরক্ষিত থাকে supabase/schema.sql-এর RLS নিয়মে।
   কখনোই service_role / secret key এখানে দেবেন না।
   দুটি ঘর ফাঁকা থাকলে অ্যাপ আগের মতো শুধু এই ব্রাউজারে ডেটা রাখবে। */
window.JK_SUPABASE = {
  url: '',      // যেমন: 'https://abcdefghijkl.supabase.co'
  anonKey: ''   // যেমন: 'eyJhbGciOi...' বা 'sb_publishable_...'
};
