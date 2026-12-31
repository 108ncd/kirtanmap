// Kirtan Map settings. This is the only file you need to edit.
window.KIRTAN_CONFIG = {
  // From Supabase: Project Settings > API. Leave empty to run in demo mode.
  SUPABASE_URL: "https://hthbpdfhlzvdmbquojws.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0aGJwZGZobHp2ZG1icXVvandzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA5NzcyOTQsImV4cCI6MjEwNjU1MzI5NH0.waLxMUniOcA0pZhxzt2-UgvwcrKDjWU1LpXTypKnyDI",

  // Where the map starts before someone shares their location.
  DEFAULT_CENTER: { lat: 45.5089, lng: -73.5617, label: "Montréal" },
  DEFAULT_ZOOM: 12,

  // Domains that open in French. Everything else opens in English
  // (unless the visitor's phone is set to French).
  FRENCH_DOMAINS: ["trouvekirtan.com", "www.trouvekirtan.com"],

  // Shown in the header.
  SITE_NAME: { en: "Kirtan Map", fr: "Trouve Kirtan" },

  // Optional contact for the "About" line in the footer.
  ORGANIZER_CONTACT: "",

  // Mridanga lessons and harmonium rentals.
  // Requests from both forms are saved in the database and listed under "Review".
  // If saving fails, the form offers to send an email to this address instead.
  CONTACT_EMAIL: "108.ncd@gmail.com",
  // Optional links. Leave "" to hide the button.
  MRIDANGA_VIDEOS_URL: "",   // members' video lessons page (for example your ateliers.espacebhakti.ca page)
  MRIDANGA_YOUTUBE_URL: "",  // the public "Tambours du kirtan" YouTube channel
  // Rental prices, in Canadian dollars (same for harmoniums and mridangas). 3 months minimum.
  // Remove a line to hide that option. BUY_PRICE: price to buy a harmonium (null hides it).
  HARMONIUM_RATES: { three_months: 70, six_months: 130 },
  HARMONIUM_BUY_PRICE: 700,
  // Harmonium photos: put image files in a "photos" folder and list them here,
  // e.g. ["photos/harmonium-1.jpg", "photos/harmonium-2.jpg"]. Empty hides the gallery.
  HARMONIUM_PHOTOS: []
};
