// What people want a bot for, shown on the welcome page. `flow` and `app` are the ids of the
// FLOW_TEMPLATES and APP_TEMPLATES offered for it (the first is the best fit). The texts reach
// the screen through t(variable), so data.test.ts checks their Russian and that the ids exist.
export const GOALS = [
  { id: 'sell', title: 'Sell something', hint: 'Show products and take orders', flow: ['digital', 'food_order'], app: ['digital_shop', 'coffee_shop', 'course'] },
  { id: 'book', title: 'Take bookings', hint: 'Let people pick a day and time', flow: ['booking', 'appointment', 'event'], app: ['services', 'clinic', 'gym'] },
  { id: 'quiz', title: 'Run a quiz', hint: 'Ask questions and show a score', flow: ['scored-quiz', 'quiz'], app: ['signup', 'webinar'] },
  { id: 'help', title: 'Answer questions', hint: 'Support and FAQ in one chat', flow: ['faq', 'feedback'], app: ['help_center', 'feedback'] },
  { id: 'leads', title: 'Collect leads', hint: 'Get names and contacts from visitors', flow: ['leads', 'lead_magnet', 'newsletter'], app: ['signup', 'newsletter', 'launch'] },
  { id: 'other', title: 'Something else', hint: 'Start with a simple menu', flow: ['menu', 'jobs'], app: ['links', 'portfolio'] },
] as const;
