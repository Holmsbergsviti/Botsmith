// What people want a bot for, shown on the welcome page. `template` is a FLOW_TEMPLATES id;
// the texts reach the screen through t(variable), so data.test.ts checks their Russian.
export const GOALS = [
  { template: 'digital', title: 'Sell something', hint: 'Show products and take orders' },
  { template: 'booking', title: 'Take bookings', hint: 'Let people pick a day and time' },
  { template: 'scored-quiz', title: 'Run a quiz', hint: 'Ask questions and show a score' },
  { template: 'faq', title: 'Answer questions', hint: 'Support and FAQ in one chat' },
  { template: 'leads', title: 'Collect leads', hint: 'Get names and contacts from visitors' },
  { template: 'menu', title: 'Something else', hint: 'Start with a simple menu' },
] as const;
