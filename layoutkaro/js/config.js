/* LayoutKaro · settings
   The only file to edit when going live or changing prices. The website pricing page and the app both read it. */
'use strict';
window.LK_CONFIG = {
  // "local" = works fully in this browser with demo data (for localhost testing).
  // "api"   = uses the EasyCutList API + Supabase login + Razorpay.
  mode: 'local',
  // false = no payment locks anywhere (use while building). Set true before going live.
  paywall: false,
  apiBase: 'http://localhost:3000',          // live: https://<your-render-api>.onrender.com
  appUrl: 'app.html',
  gst: 18,
  yearlyDiscount: 0.25,
  // credit packs: n credits for p rupees (+ GST). 1 credit = 1 house plan project up to 3BHK.
  packs: [
    {n:1,  p:299,  t:'Single project', d:'Try it on a live client'},
    {n:5,  p:1199, t:'5 projects',     d:'For a small studio', pop:1},
    {n:15, p:2999, t:'15 projects',    d:'For busy fabricators', bv:1}
  ],
  // monthly plans: m rupees per month (+ GST), n projects every month
  plans: [
    {t:'Layout Pro',   m:1799, n:10, f:['10 projects every month','Branded quotation PDF','All layout options','Own rate card, unused credits roll over 1 month'], pop:1},
    {t:'Business',     m:4999, n:40, f:['40 projects every month','3 users','Quote history and CRM','Priority WhatsApp support'], bv:1},
    {t:'ASM + Layout', m:2499, n:10, f:['Cutlist Builder (ASM) plan','+ 10 layout projects a month','One bill instead of two','Best if you already use ASM']}
  ],
  contact: {
    whatsapp: '+91 00000 00000',               // TODO: your WhatsApp Business number
    email: 'support@layoutkaro.com',          // TODO: create this mailbox
    company: 'Nectar Modulars',               // TODO: legal entity name for invoices and policies
    city: 'Pune, Maharashtra'
  }
};
