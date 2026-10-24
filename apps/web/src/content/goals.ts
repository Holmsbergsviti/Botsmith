// What people want a bot for, shown on the welcome page. `bundle`, `flow` and `app` are the ids of the
// BUNDLES (chat and app together), FLOW_TEMPLATES and APP_TEMPLATES offered for it (the first is the best fit). The texts reach
// the screen through t(variable), so data.test.ts checks their Russian and that the ids exist.
export const GOALS = [
  { id: 'sell', title: 'Sell something', hint: 'Show products and take orders', bundle: ['bakery', 'digital_shop', 'coffee_shop', 'coaching'], flow: ['digital', 'food_order'], app: ['digital_shop', 'coffee_shop', 'bakery', 'coaching'] },
  { id: 'book', title: 'Take bookings', hint: 'Let people pick a day and time', bundle: ['barbershop', 'clinic', 'gym', 'pet_care', 'guesthouse', 'apartment'], flow: ['booking', 'appointment', 'trial_class', 'event'], app: ['services', 'barbershop', 'pet_care', 'guesthouse', 'clinic', 'gym'] },
  { id: 'quiz', title: 'Run a quiz', hint: 'Ask questions and show a score', bundle: ['trivia'], flow: ['scored-quiz', 'quiz'], app: ['trivia_night', 'signup', 'webinar'] },
  { id: 'help', title: 'Answer questions', hint: 'Support and FAQ in one chat', bundle: ['help_center', 'feedback'], flow: ['faq', 'support_ticket', 'rating', 'feedback'], app: ['help_center', 'feedback'] },
  { id: 'leads', title: 'Collect leads', hint: 'Get names and contacts from visitors', bundle: ['launch', 'giveaway', 'webinar', 'conference', 'newsletter'], flow: ['leads', 'property', 'lead_magnet', 'waitlist', 'giveaway', 'welcome_series', 'newsletter'], app: ['signup', 'conference', 'newsletter', 'launch', 'giveaway_app'] },
  { id: 'game', title: 'Run a game or LARP', hint: 'Quests, dice, characters and sign-ups', bundle: ['larp_weekend', 'character_creator', 'treasure_hunt', 'faction_sorting', 'quest_board', 'text_adventure'], flow: ['dice_roller_chat', 'character_creator_chat', 'treasure_hunt_chat', 'text_adventure_chat'], app: ['larp_weekend', 'larp_club', 'tournament', 'dice_roller'] },
  { id: 'other', title: 'Something else', hint: 'Start with a simple menu', bundle: ['podcast'], flow: ['menu', 'watchlist', 'movie_picker', 'jobs'], app: ['links', 'portfolio', 'podcast'] },
] as const;
