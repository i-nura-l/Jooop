// Public settings for the survey page, the orderer cabinet and the admin console.
// The Supabase anon key is safe to publish: row level security decides what it can read.
window.JOOOP_CONFIG = {
  supabaseUrl: "https://bmbcfbnqsssowtukzhkp.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJtYmNmYm5xc3Nzb3d0dWt6aGtwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyOTY2ODYsImV4cCI6MjExMTg3MjY4Nn0.LxXvkebZd5nh-SlQutpeoYf-98-3DDxT_Ps8gScgQfM",
  botUsername: "",      // optional: found automatically once the bot token is set in Supabase
  bankDetails: "",      // shown to orderers when they fund a survey, e.g. "MBank\nAccount: ...\nRecipient: ..."
};
