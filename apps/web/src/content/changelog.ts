// Product updates shown on /whats-new, newest first.
// Add an entry here whenever a change ships (one entry per release/PR),
// and its Russian in i18n/ru/changelog.ts (a test checks every entry has one).

export interface ChangelogEntry {
  date: string; // YYYY-MM-DD
  title: string;
  tag: 'New' | 'Improved' | 'Fixed';
  items: string[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    date: '2026-11-03',
    title: 'Game buttons can\'t be tapped twice',
    tag: 'Fixed',
    items: [
      'The flow builder warns you before you publish when a button leads nowhere, when blocks go round in a circle without waiting for the person (the bot would stop partway), or when nothing leads to a block. Tap the amber "to check" chip to jump to each one',
      'New for message blocks: Buttons work once. After a tap the buttons turn into "✓ the choice", so an old message can\'t be tapped again. Links and Mini App buttons stay',
      'The game templates use it: tapping Attack on a fight already won no longer pays out again, and a sorting quiz, an accusation or a sign-up can\'t be sent twice. Help buttons keep working',
      'Crypt of Ashes: no running to camp in the middle of a fight, fleeing gives the room back, and after the dragon you can play again with the same hero',
    ],
  },
  {
    date: '2026-11-02',
    title: 'Roll back a publish, and get data from any API',
    tag: 'New',
    items: [
      'New block: Get data from an API. Look up an order, a booking or the weather, save values from the answer and use them in later messages, and go one way if it worked and another if it failed. Try it in the test chat: the call is made for real',
      'The flow builder keeps your last 20 published versions. Open Published versions (the clock button) to put an earlier one back on the canvas, try it in the test chat, and publish it to make it live again',
    ],
  },
  {
    date: '2026-11-02',
    title: 'Forgot your password? Get back in',
    tag: 'New',
    items: [
      'Forgot password? on the login page sends a link to choose a new password, by email and, if your account has Telegram connected, from the Botsmith bot. The link works once, for one hour',
      'Choosing the new password signs you out on every other device',
      'Bots no longer answer twice when Telegram resends a message after a slow reply',
    ],
  },
  {
    date: '2026-11-01',
    title: 'A real foam-weapon tournament',
    tag: 'New',
    items: [
      'The Shield Cup for eight teams: a captain registers a team (3 to 8 players, aged 12 or over, with a parent\'s phone) after a three-question safety quiz and a pledge. Wrong answers explain why and ask again',
      'At the gate the game master gives out a weapon-check code, and each team draws a slot card from a hat that sets its first match. After a match the referee hands the winners a card, and typing its code moves the team up the bracket: round one, semi-finals, the final',
      'The Mini App counts teams, weapon checks, slots and every round live. An injury button alerts the game masters at once with the parent to call, foul reports are logged, and teams vote for the fairest rival. The game master gets every code from /gm',
    ],
  },
  {
    date: '2026-10-31',
    title: 'A real LARP weekend game',
    tag: 'New',
    items: [
      'The Emberfall weekend for ages 12 to 17, from sign-up to goodbye: the age is checked, a parent or guardian is asked for and has to agree, health notes are logged, and a packing list is ticked off, shared with the Mini App',
      'At the gate a code checks players in. Two factions, the Silver Eagles and the Iron Wolves, take four missions: the game master calls a word to start one, each faction reads its own briefing, and a word found in the field finishes it and wins points on a live scoreboard',
      'A Help button alerts the game masters at once with the parent to call, or takes a private report, and a goodbye code asks for feedback. The game master gets every code from /gm',
    ],
  },
  {
    date: '2026-10-30',
    title: 'Hero Forge: a real character sheet',
    tag: 'New',
    items: [
      'Forge a hero in the chat: a name, stats rolled with dice (with one reroll), a race and a class that each add to them, a trait, a pet and a motto. Your class gives a starting kit and a power',
      'Then use the sheet at the table: ability checks with a real d20 and natural 20s and 1s, hit points to damage and heal, a gear list shared with the Mini App, and level ups the game master unlocks with a code',
      'Every new hero is logged for the game master, who also gets the level-up codes from /gm. The Mini App is the codex of races, classes and traits',
    ],
  },
  {
    date: '2026-10-29',
    title: 'A real guild quest board',
    tag: 'New',
    items: [
      'The Ashford Guild: join as a Fighter, Scout, Scholar or Bard and take six quests from the board: dice skill checks (a role gives +3 on its own kind), riddles, a cipher, a word to fetch from a person, and a boss fight of three rounds',
      'Quests cost stamina, which the game master refills by calling a tavern code. XP raises your rank from Novice to Legend, higher ranks open harder quests, and gold buys a lucky charm, an energy tonic or a cloak',
      'Hidden treasure codes pay gold, your quest log and satchel are shared with the Mini App, and the Mini App shows what the whole guild has done. The game master gets every answer and code from /gm',
    ],
  },
  {
    date: '2026-10-28',
    title: 'A real treasure hunt game',
    tag: 'New',
    items: [
      'The Lost Crown of Eldermoor: four teams race through five real places. A riddle leads to each place, a code on a sign there unlocks the next riddle, points and a letter',
      'Every team goes round a different way, so they cannot follow each other, and the five letters come in a different order for each: at the end they unscramble them into the name of the treasure',
      'Hints cost a point. The Mini App shows how far each team has got, live, and the game master gets every code, the routes and the answer by sending /gm with a password',
    ],
  },
  {
    date: '2026-10-27',
    title: 'A real murder mystery game',
    tag: 'New',
    items: [
      'Murder at Blackwood Manor, for six guests and a game master: each player types the code on their character card to get a secret role with an alibi, a secret, a goal and questions to ask the others. One of them is the killer',
      'Clue cards hidden in the room carry codes that add evidence to each player\'s notebook; the game master announces round codes for personal twists, and a final code for the reveal, the solution and the scores',
      'Everyone accuses one person, once. The game master gets every code and the solution by sending /gm with a password, and the Mini App shows how many accusations are in',
      'Texts can hide a secret behind a spoiler, so it is only read when tapped',
    ],
  },
  {
    date: '2026-10-26',
    title: 'Two real games: a dungeon RPG and the House Cup',
    tag: 'New',
    items: [
      'Crypt of Ashes: a text RPG that lives in the chat. Pick a class, and your hero (hit points, gold, potions, XP, level) is saved between visits. Eight rooms with monsters, chests and traps, dice fights, a camp to rest and shop in, level-ups and a dragon. The buttons on the keyboard open your sheet, backpack and potion from anywhere',
      'House Cup: players are sorted into four houses and send in the codes of tokens hidden around the venue. Each code is a point for their house, once per player, and the Mini App shows a live scoreboard',
      'Check an answer can compare with a saved value ("hp is more than {{ehp}}"), Set a value can keep a number within a saved limit like {{maxhp}}, and Roll dice can roll without a message',
    ],
  },
  {
    date: '2026-10-25',
    title: 'Games and LARP: dice, characters and 10 game templates',
    tag: 'New',
    items: [
      'Two new chat blocks under Games: Roll dice (d20, 2d6+3 and the like) and Set a value, which remembers hit points, gold or a faction for each player and can add to it, subtract from it or keep it within a range',
      'Ten templates for LARPers and game masters, each a chat and a Mini App: a weekend sign-up, a character creator, a dice roller, faction sorting, a treasure hunt, a murder mystery, a dungeon adventure, a quest board, a club page and a battle tournament',
      'Sign-ups ask for a parent or guardian, and every real-world game starts with safety rules',
      'A new goal on the welcome page: Run a game or LARP',
    ],
  },
  {
    date: '2026-10-25',
    title: '100 more templates, for 50 kinds of business',
    tag: 'New',
    items: [
      'Fifty new businesses, from a hair salon, a dentist and a yoga studio to a pizzeria, a florist, a plumber and a law office: each is a chat bot and a Mini App made to go together',
      'Every Chat + app template can also be used for just the chat or just the Mini App, so a chat-only bot can start from any of them',
      'Search the Templates page, and filter the templates in the flow builder by category',
    ],
  },
  {
    date: '2026-10-23',
    title: 'Extra fields in price lists',
    tag: 'New',
    items: [
      'A price list can now have extra fields for every row, such as a short description: add them under Extra fields, then fill in a box per row',
      'The extras show in small text under the name; empty ones are left out',
      'A Duration field tells a booking block how long each service takes',
    ],
  },
  {
    date: '2026-10-23',
    title: 'Bold, italic and more in your messages and app texts',
    tag: 'New',
    items: [
      'Select words in a chat message, a question or an app text block and press Bold, Italic, Underline, Strikethrough, Spoiler, Code or Link (or Ctrl/Cmd+B, I, U)',
      'A small preview under the box shows how it will look. In Telegram it is sent as real formatting; in the test chat and the Mini App it looks the same',
      'What people answer can never change the formatting of your message',
      'The marks are plain characters, like **bold** and __italic__, so you can also type them anywhere in the app builder',
    ],
  },
  {
    date: '2026-10-23',
    title: 'Set your bot\'s profile picture from Botsmith',
    tag: 'New',
    items: [
      'In Bot settings, Start screen, choose a profile picture: it is set in Telegram when you save (or when you publish a draft)',
      'The big picture above the start text can only be changed in BotFather with /setdescriptionpic: Telegram offers no other way',
    ],
  },
  {
    date: '2026-10-23',
    title: 'Edit what people see before they press Start',
    tag: 'New',
    items: [
      'In Bot settings, a new Start screen section: the text Telegram shows in an empty chat, and the short line on the bot profile',
      'A small preview shows how it looks in Telegram. On a live bot, saving updates it in Telegram at once; on a draft it is sent when you publish',
      'Changing the bot name now changes it in Telegram too. No visit to BotFather needed',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Reset your testing data from Analytics',
    tag: 'Improved',
    items: [
      'The "Start fresh" tick box is gone from publishing: going live never deletes anything',
      'To clear the chats, sign-ups and numbers from your testing, press Reset data at the top of Analytics',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Signing up with Telegram keeps your draft and your page',
    tag: 'Fixed',
    items: [
      'Telegram opens its sign-in link in a new tab. Your draft now moves into your new account anyway, and the tab you came from carries on by itself instead of showing "Bot not found"',
      'No more "draft is no longer available" message when the draft was already moved',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Create your Telegram bot without BotFather',
    tag: 'New',
    items: [
      'When you publish, tap Create my bot in Telegram: Botsmith asks Telegram to make the bot, you confirm one screen, and it goes live on its own',
      'The bot is yours: you own it and can still manage it in BotFather',
      'No bot key to copy. Already have a key? "I already have a bot key" is still there',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Publish always asks for the bot key when it is missing',
    tag: 'Improved',
    items: [
      'Pressing Publish in the app builder or the chat builder now opens the Publish to Telegram steps whenever the bot has no bot key yet, not only on the bot page',
      'The Save draft button is gone: drafts save by themselves',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Offer your products as bookable services',
    tag: 'New',
    items: [
      'In a booking block, "Services come from" can now be one of your products, or all of them',
      'The service takes the product\'s title and price in Stars; write its length in the description, like "45 min"',
    ],
  },
  {
    date: '2026-10-22',
    title: 'The builders now show the whole error',
    tag: 'Fixed',
    items: [
      'When something in a draft needs fixing, the full message shows in a red bar under the header instead of being cut off',
    ],
  },
  {
    date: '2026-10-22',
    title: 'A simpler panel when you click a block',
    tag: 'Improved',
    items: [
      'Clicking a block now shows what it says and where it sits: its text, title and size',
      'Colours, fonts, corners and animation moved behind a Change the look button, with a Back button to return',
    ],
  },
  {
    date: '2026-10-22',
    title: 'The link after a booking is easier to find',
    tag: 'Improved',
    items: [
      'Click the Book button in the preview and you can now set the button that shows after booking, and where it goes: a website or a page of your app',
      'That button now shows under the form in the preview, so you can see it and change how it looks',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Build your bot first, sign up when you publish',
    tag: 'New',
    items: [
      'New visitors go straight to picking a template and building: no account, no email, no Telegram bot key needed to start',
      'Try your bot in the test chat right away',
      'When you press Publish, you make a free account and add your bot key. Your draft moves into the account with you',
      'Until then the draft is kept for 30 days in this browser',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Your drafts save themselves',
    tag: 'Improved',
    items: [
      'The app builder and the flow builder now save your draft a few seconds after your last change, so there is no need to press Save',
      'The top of the builder shows Saving… and then that the draft is saved. Publish is still what makes it live',
      'If something in the draft needs fixing, it says so instead of saving it half-finished',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Analytics that show what people actually did',
    tag: 'Improved',
    items: [
      'The "Most used blocks" list is gone: it only counted how often chat commands ran',
      'In its place: bookings and form answers per form, a daily chart of them, and what sold in Stars, best first',
    ],
  },
  {
    date: '2026-10-22',
    title: 'A heads-up when your Mini App button is slow to show',
    tag: 'Improved',
    items: [
      'After you publish, Botsmith now says the button can take a few moments to appear in Telegram',
      'If it does not show, close and reopen Telegram: that is the quickest fix',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Customers can cancel or move their own booking',
    tag: 'New',
    items: [
      'Under the booking block, a customer sees "Your bookings" with every booking still ahead',
      'They can cancel one, with a reason if they like, and you get a message in Telegram',
      'They can also move it to another free day and time. The old time becomes free, and you are told what changed',
    ],
  },
  {
    date: '2026-10-22',
    title: 'See and cancel bookings, and tell your customers',
    tag: 'New',
    items: [
      'Bookings now have their own list under Submissions, with the day, time, service and who booked, soonest first',
      'Cancel one booking or several at once. The times become free again',
      'Customers are told in Telegram, and you can add a message saying why',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Bookings that use the services you already listed',
    tag: 'New',
    items: [
      'A booking block can take its services from a Price list or Feature list, so you write them once and a change shows in both',
      'Right-click a block in the builder (or press and hold on a phone) for a menu: Make a booking from this, Duplicate, Copy and Delete',
      'Show a button after someone books, to open a website or a page of your app, for example to leave a comment',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Disconnect Telegram from your account',
    tag: 'New',
    items: [
      'On Your account, tap Disconnect Telegram to take it off again. Your bots stay with the account',
      'It is only offered when you have another way to sign in, so you can never lock yourself out',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Connect Telegram to your Google account',
    tag: 'New',
    items: [
      'On Your account, tap Connect Telegram: Botsmith opens in Telegram and asks you to confirm',
      'After that, Google and Telegram are the same account: sign in with either and see the same bots',
      'Bots you already made through Telegram move to your account when you connect',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Delete a single submission or booking',
    tag: 'New',
    items: [
      'Each row under Submissions now has a delete button, so you can remove one answer or cancel one booking',
      'Deleting a booking gives that time back, so someone else can book it',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Give your whole Mini App a theme',
    tag: 'New',
    items: [
      'Pick a ready-made look (Midnight, Café, Garden, Poster, Blush or Clean blue) and the whole app changes at once',
      'Fine-tune the page, text, card and hint colours, one font for everything, and square, soft or round corners',
      'What you set on a single block still wins over the theme',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Let people book a time in your Mini App',
    tag: 'New',
    items: [
      'New Booking block: people pick a service, a day and a free time, then leave their name',
      'Set your services with a price and length, your open days and hours, and how far ahead people can book',
      'A booked time is taken for as long as the service lasts, so nobody can double-book it',
      'Bookings land in Submissions, and you get a message in the chat',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Links work in the test chat',
    tag: 'Improved',
    items: [
      'Link buttons and web addresses in a message now open when you click them while trying your bot',
      'A link that cannot be followed there, like a Telegram-only one, says it will work on the bot',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Move and restyle the Mini App menu button',
    tag: 'New',
    items: [
      'Put the ☰ menu button on the left, in the middle or on the right of the top bar, or let it float in any corner',
      'Change its colours, corners, border, shadow and size, or give it your own emoji or picture',
      'Style the list of pages that opens from it too: background, text colour, font, corners, border and shadow',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Work with several Mini App blocks at once',
    tag: 'New',
    items: [
      'Select several blocks (Shift-click, or the Select several button) and change their look and animation together',
      'Give one block\'s animation, look or font to all blocks, to blocks of the same kind, or to the selected ones',
      'Copy blocks and paste them on another page, or even in another app',
      'Drag a block onto a page tab to move it to that page, or pick the page under Move to page',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Extra fields in lists',
    tag: 'New',
    items: [
      'The list block can now have extra fields on every point, such as a price, a duration or a specification: add them under Extra fields, then fill them in for each point',
      'Each extra field can be styled on its own, in one point or in all of them',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Style every row in your Mini App',
    tag: 'New',
    items: [
      'Click a question, an answer, a review, a price, a list point, a form field or a gallery picture in the preview to style just that row',
      'Or style the same thing in all rows at once, and then change a single row on top of it. Styles follow their rows when you reorder or remove them',
      'Contact details (phone, email, address, hours) can be styled too',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Style every line and picture in your Mini App',
    tag: 'New',
    items: [
      'Click a title, a line of text, a caption, a picture or a button in the preview to style just that one: colour, size, font, corners, border, shadow, and an emoji or picture next to it',
      'The parts of the selected block are also listed in its Look section, so you can pick them without clicking',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Style your Mini App blocks',
    tag: 'New',
    items: [
      'Every block now has a Look section: text and background colours, size, weight, alignment, a font, rounded corners, a border and a shadow',
      'Buttons also get their own look, with an emoji or a picture next to the label',
    ],
  },
  {
    date: '2026-10-22',
    title: 'Any size for Mini App blocks',
    tag: 'Improved',
    items: [
      'Drag a block’s side or bottom handles to any width and height you like, not just a half or a third. It snaps to the usual sizes when you get close',
      'In the block’s Size settings, sliders set the exact width, position and height',
    ],
  },
  {
    date: '2026-10-22',
    title: 'A personal list in your Mini App',
    tag: 'New',
    items: [
      'The new My list block lets every person keep their own list in your app, like films to watch. They add, tick off and remove items, and it is saved to their account',
      'It uses the same storage as the bot’s Save to list and Show list blocks, so a list with the same name shows up in both. Forms keep collecting answers for you in Submissions',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Animations in your Mini App',
    tag: 'New',
    items: [
      'Give any block an animation: fade in, slide in from a side, zoom in, or a pulse that keeps a button catching the eye. Choose the speed and a short or long wait before it starts',
      'Blocks play their animation when someone scrolls to them. Switch the preview to Try it to watch them',
      'Apps with several pages can fade or slide when people move between pages. People who ask their phone to reduce motion see none of it',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Mini App templates with pages',
    tag: 'Improved',
    items: [
      'Ten bigger Mini App templates are now split into pages (for example Menu, Reviews and Visit for a café, or Classes, Membership and Free trial for a gym), some with a ☰ menu and some with tabs',
      'The chat and app bundles that use them come with the pages too',
    ],
  },
  {
    date: '2026-10-21',
    title: 'No more blank page from Google in Telegram',
    tag: 'Fixed',
    items: [
      'Google refuses to sign people in from inside Telegram and showed a blank page, so the Google button is now left out there. Use Continue with Telegram or email, or open Botsmith in your browser to use Google',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Pages in your Mini App',
    tag: 'New',
    items: [
      'Split your app into pages (Prices, Book, About…): add them with the + Page button above the preview, then name them and give each an emoji',
      'People move between pages with a ☰ menu at the top or with tabs along the bottom, your choice',
      'A Button block can now take people to another page of the app',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Sign in with Telegram on the website',
    tag: 'New',
    items: [
      'The log in and sign up pages now have Continue with Telegram: the Botsmith bot sends you a link that signs you in. Your account is the same one you use in the Telegram app',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Place Mini App blocks where you want them',
    tag: 'Improved',
    items: [
      'A Try it switch above the preview lets you use your app like a visitor: open the questions, press the buttons, fill the form. Nothing is sent or charged',
      'A narrow block can now sit on the left, in the centre or on the right of its row, or anywhere in between: use the Position buttons and the arrows next to the block',
      'Resize a block from either side: drag its left or right blue handle and the other edge stays where it is',
    ],
  },
  {
    date: '2026-10-21',
    title: 'A quick guide to your bot',
    tag: 'New',
    items: [
      'A Quick guide on every bot page explains the chat builder and the Mini App builder, how Save and Publish work, and what each section is for. Hide it when you know your way around, and bring it back with the Guide button',
      'A ? button in both builders explains what is on that screen',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Resize every block in your Mini App',
    tag: 'New',
    items: [
      'Every block can now be a full row, two thirds, a half or a third wide, so blocks can sit side by side (two buttons, a picture next to a text)',
      'Set a block taller or shorter too: pictures and videos are cropped to the height you pick',
      'Drag the blue handles on the selected block in the preview, or use the new Size buttons next to the block',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Personal lists: let people save things in your bot',
    tag: 'New',
    items: [
      'Two new blocks: Save to list remembers something a person typed (a film to watch, a wish, a note), and Show list shows it back',
      'Under the list, every item has buttons to tick it off, edit it, remove it and move it up, and ➕ adds a new one. Each person has their own list',
      'A new template, Watchlist, shows how it works. The test chat tries lists too',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Start fresh after testing',
    tag: 'New',
    items: [
      'Clear the submissions, chats and statistics you collected while trying your bot out, from the bot settings or right on the Submissions, Analytics and Inbox screens',
      'When you publish a draft to Telegram, a ticked box clears your test data as it goes live',
      'Payment records and people who paid are always kept',
    ],
  },
  {
    date: '2026-10-21',
    title: 'A notifications inbox for your account',
    tag: 'New',
    items: [
      'A bell in the top bar collects what you should know: a bot about to pause or paused, a bot key Telegram rejects, a payment problem, a subscription ending, or the Free plan limit',
      'It only tells you. Botsmith never changes your plan or your bots because of a notification',
    ],
  },
  {
    date: '2026-10-21',
    title: 'See what is new at a glance',
    tag: 'New',
    items: [
      'The Inbox and Submissions cards on a bot, and the bot in Your bots, now show a count of what arrived since you last looked: 1, 3, 10 or 99+',
      'Opening Inbox or Submissions clears the count',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Free bots pause when nobody uses them',
    tag: 'New',
    items: [
      'A Free bot that nobody has messaged or edited for 30 days is paused. You get a message in Telegram and a notice on the bot a week before',
      'Restart a paused bot with one click, which also starts a fresh month. Grow bots never pause',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Botsmith now notices a revoked bot key',
    tag: 'New',
    items: [
      'If a bot key is revoked or changed in @BotFather, Botsmith now shows a red notice on the bot and "Key problem" in Your bots, instead of still saying Live',
      'Paste the new key right on the bot page and the bot starts answering again, with no need to rebuild anything',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Try it right away, and never lose changes by accident',
    tag: 'Improved',
    items: [
      'A new bot made from a template or bundle is published straight away, so you can try the chat and open the Mini App at once. After that, only your later changes need Publish',
      'A bar under the editor now says clearly when you have unsaved changes (lost if you leave) or saved changes that are not live yet, with Save draft and Publish buttons',
      'Leaving the editor with unsaved changes asks first',
    ],
  },
  {
    date: '2026-10-21',
    title: 'A chat and a Mini App, made to match',
    tag: 'New',
    items: [
      'When you start a new bot you can now pick a bundle: a chat bot and a Mini App for the same business, loaded together',
      '19 bundles to start from, from barbershop, bakery and clinic to webinar, newsletter and trivia night',
      'The Templates page has a new Chat + app tab, to load a bundle into a bot you already have',
      'Chat buttons can open the bot\'s own Mini App, with no link to paste (the new App button in the flow builder)',
      'Answers collected in the chat and in the app land in the same Submissions list',
    ],
  },
  {
    date: '2026-10-21',
    title: 'More templates and safer deleting',
    tag: 'New',
    items: [
      '8 new bot templates: support tickets, ratings, launch waitlist, property enquiries, giveaway, welcome series, movie picker and a free trial class',
      '8 new Mini App templates: barbershop, bakery pre-orders, podcast, conference, pet care, coaching sessions, giveaway and guesthouse',
      'Deleting a bot now asks you to type its name first',
      'The empty Your bots screen has a single button to create your first bot',
    ],
  },
  {
    date: '2026-10-21',
    title: 'See what you will be charged, live',
    tag: 'New',
    items: [
      'A live total on the Account page and above your bots shows what the last 30 days cost on your plan, updating as people use your bots',
      'The total is broken down into people, AI answers and the share of sales',
      'The Account page and the Your bots list have a cleaner look, with published bots and drafts in their own sections',
      'Edits and deletes now show up everywhere right away, instead of after a refresh',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Stronger security',
    tag: 'Improved',
    items: [
      'Changing your password now signs out every other device, and a new "Sign out everywhere" button on the Account page does it on demand',
      'New passwords can no longer be a very common one, your email, or longer than 72 characters',
      'Bot tokens are stored with stronger, tamper-proof encryption',
      'Only Botsmith itself can call its API from a browser, and links in a Webhook block are checked more carefully',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Up to date: the new way to start',
    tag: 'Improved',
    items: [
      'The home page and the Botsmith bot in Telegram now describe the new start: say what your bot is for, build and test it, publish when ready',
      'In Telegram, /mybots shows drafts with a Publish button',
      'The newsletter form on the home page shows clear errors and a tidier footer',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Grow prices in cents per person',
    tag: 'Improved',
    items: [
      'Grow now starts at $4.99 a month for 500 people, about 1¢ each',
      'The price bands are shown per person (0.5¢, 0.3¢, 0.2¢, 0.1¢) instead of per 1,000 people',
      'AI answers past the included ones cost 0.1¢ each',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Add blocks anywhere in your Mini App',
    tag: 'Improved',
    items: [
      'Press the + between two blocks in the preview to add a block exactly there',
      'The block you select gets a small toolbar to move it up or down, copy it or delete it',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Lower prices on Grow',
    tag: 'Improved',
    items: [
      'Grow now starts at $5 a month for 500 people, down from $9',
      'Extra people cost less too: 5,000 people is now $27.50 a month instead of $54, and 25,000 is $87.50 instead of $194',
      'Free stays as it is',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Build your bot as a list of steps',
    tag: 'New',
    items: [
      'After you say what your bot is for, choose a chat bot or a Mini App, then a starting template',
      'The flow builder opens as a simple list: each command and what the bot does after it. The old map is one tap away',
      'Add and remove steps without drawing arrows, and your older text commands move into the same list',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Continue with Google',
    tag: 'New',
    items: [
      'Sign up or log in with your Google account, no password to remember',
      'If you already have a Botsmith account with the same email, Google sign-in opens that account',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Choose photos from your gallery',
    tag: 'New',
    items: [
      'Pick a photo from your phone gallery or computer for messages, broadcasts, channel posts and Mini App blocks',
      'Photos are shrunk before uploading; JPG, PNG and WebP up to 5 MB. Pasting an image link still works',
    ],
  },
  {
    date: '2026-10-21',
    title: 'A simpler bot page',
    tag: 'Improved',
    items: [
      'Tools are grouped into Build, Talk, Grow and Results, and a draft shows only what it can use',
      'A Next step card shows the one thing to do now: test, publish, then share the link',
      'Adding a bot with a key from @BotFather is now 2 steps; pick a template in the flow builder',
      'Text commands moved under Advanced',
    ],
  },
  {
    date: '2026-10-21',
    title: 'Build first, connect Telegram last',
    tag: 'New',
    items: [
      'After sign-up, pick what your bot is for and start with a ready draft, no Telegram bot needed',
      'Publish to Telegram walks you through @BotFather and asks for the bot key only at the end',
      'Practice bots are now called drafts, and the dashboard shows which ones are not live yet',
    ],
  },
  {
    date: '2026-10-20',
    title: 'Botsmith in Russian',
    tag: 'New',
    items: [
      'The whole site is now in English or Russian: switch with EN / RU in the top bar',
      'Russian is picked automatically when your browser speaks it, and your choice is remembered',
      'Templates load in the language you use, so a Russian bot starts with Russian texts',
    ],
  },
  {
    date: '2026-10-20',
    title: 'Terms of service and privacy policy',
    tag: 'New',
    items: [
      'Added a terms of service and a privacy policy that say what Botsmith collects, why, who it is shared with and how to delete it',
      'Signing up now asks you to agree to them, and the Botsmith bot links to them',
    ],
  },
  {
    date: '2026-10-20',
    title: 'Try Botsmith without a bot',
    tag: 'New',
    items: [
      'Sign up and press "Try without a bot" to build flows and Mini Apps and test them in the test chat, no BotFather token needed',
      'When you are ready, paste your token on the bot page: everything you built goes live right away',
    ],
  },
  {
    date: '2026-10-20',
    title: 'Safer sign-in and a tidier site',
    tag: 'Improved',
    items: [
      'After 5 wrong passwords, sign-in for that email pauses for 15 minutes; sign-ups are limited per address too',
      'Sign-ins now last 30 days, and emails are no longer case-sensitive',
      'Cleaner top menu: What\'s new, Account and Log out are icons',
      'Pricing explains sales in plain words',
      'Fixed buttons breaking onto two lines on phones and landing sections showing up blank while scrolling',
    ],
  },
  {
    date: '2026-10-19',
    title: 'Share a bot between accounts',
    tag: 'Fixed',
    items: [
      'Adding a bot that is already in another Botsmith account now shares it, so both accounts edit the same bot and stay in sync',
      'Bots added twice before this show a "Second copy" banner with a button to switch to the live copy',
      'Someone a bot is shared with can remove it from their account without deleting it for the owner',
    ],
  },
  {
    date: '2026-10-19',
    title: 'Security fixes',
    tag: 'Fixed',
    items: [
      'Bot tokens are checked before Botsmith sends anything to Telegram with them',
      'Updated the page router and a styling tool to versions without known vulnerabilities',
    ],
  },
  {
    date: '2026-10-19',
    title: 'Mini App builder: 8 new blocks and 13 new templates',
    tag: 'New',
    items: [
      'New blocks: FAQ, gallery, countdown, contact card, video, feature list, reviews and price list',
      'New templates: café menu, gym, apartment rental, webinar, product launch, wedding, portfolio, clinic, tours, help center, language school, charity and newsletter',
      'The template picker in the builder can filter by category',
      'Clearer saving: "Save draft" keeps changes for you, Publish makes them live, and a status shows which is which',
    ],
  },
  {
    date: '2026-10-19',
    title: 'Card on file and online billing',
    tag: 'New',
    items: [
      'Add a card on your Account page to start Grow or to let your bots take payments',
      'Payments are handled by Lemon Squeezy; Botsmith never sees your card number',
      'Your account page shows what this billing period costs so far, and links to your invoices',
      "Bots without a card on file can't take payments, and you'll get a message in Telegram if a customer tries",
    ],
  },
  {
    date: '2026-10-19',
    title: 'Templates page shows the right cards again',
    tag: 'Fixed',
    items: ['Filtering templates by category no longer shows repeated "Quiz with a score" cards'],
  },
  {
    date: '2026-10-19',
    title: 'AI answers move to Grow',
    tag: 'Improved',
    items: [
      'AI answers are part of the Grow plan, with 300 a month included and then $1 per 1,000',
      'Using your own Anthropic key? Then Botsmith charges nothing for AI',
      'The pricing section has an AI answers slider, and your account page shows AI in your monthly bill',
    ],
  },
  {
    date: '2026-10-19',
    title: 'New pricing: pay as you grow',
    tag: 'Improved',
    items: [
      'Free lets up to 50 people a month try your bot',
      'Grow is $9 a month for 500 people, then each extra person costs less the bigger your audience',
      'A small share of the Telegram Stars your bots earn: 5% on Free, 2% on Grow',
      'Sliders on the pricing section show your exact monthly bill, and your account page shows the last 30 days',
    ],
  },
  {
    date: '2026-10-19',
    title: 'Made for phones',
    tag: 'Improved',
    items: [
      'Flow and app builders on phones: the canvas fills the screen, and an Add button opens a block menu that closes once you pick',
      'Tap a block for Edit, add-after, duplicate and delete; new blocks land under the selected one and link to it',
      'Editing and the test chat open as full-height panels with a Done button',
      'A menu button replaces the row of icons at the top, the bot page puts the builders first, and the inbox shows the chat list, then one chat',
    ],
  },
  {
    date: '2026-10-19',
    title: 'Inline answers',
    tag: 'New',
    items: [
      'People can type @yourbot in any chat and send one of your ready answers there',
      'Add prices, addresses, promo codes or links, each with an optional button',
      'With nothing typed, people also get a "Share this bot" option',
    ],
  },
  {
    date: '2026-10-19',
    title: 'Analytics',
    tag: 'New',
    items: [
      'New Analytics page for each bot: new people, active people, messages and Stars earned per day',
      'See which blocks of your flow run most, to spot where people stop',
      'Switch between the last 7, 30 and 90 days',
    ],
  },
  {
    date: '2026-10-19',
    title: 'Bots in several languages',
    tag: 'New',
    items: [
      'New "Choose language" block sets which languages your bot speaks and lets people pick one',
      'Messages, questions, quizzes and their buttons get a box for each extra language',
      "People who haven't picked get their Telegram app's language automatically when your bot speaks it",
    ],
  },
  {
    date: '2026-10-19',
    title: 'Paid memberships in Telegram Stars',
    tag: 'New',
    items: [
      'New "Paid membership" block: a monthly Stars subscription that Telegram renews automatically',
      'Members get a one-time invite link to your private channel or group, and are removed when they stop paying',
      'Members are tagged "member", so you can send broadcasts just to them',
      'See who pays and how many Stars a month you earn on the new Paid members page',
    ],
  },
  {
    date: '2026-10-19',
    title: 'Quizzes',
    tag: 'New',
    items: [
      'New "Quiz question" block: multiple choice with a right answer, an optional explanation and a running score',
      'Show results with {{score}} of {{quiz_total}}, or send top scorers a different way with "Check an answer"',
      'New "Quiz with a score" template to start from',
    ],
  },
  {
    date: '2026-10-19',
    title: 'AI answers',
    tag: 'New',
    items: [
      "Write a few lines about your business and your bot answers questions your flow doesn't cover",
      "It sticks to what you wrote and says when it doesn't know, instead of guessing",
      'Try it on the page before turning it on',
      'Free daily answers included, or add your own Anthropic API key for unlimited answers',
    ],
  },
  {
    date: '2026-10-18',
    title: 'Giveaways, referrals and "must join" checks',
    tag: 'New',
    items: [
      'Run giveaways in your channel or group: members press Join, and winners are drawn and announced for you',
      'Every person gets an invite link ({{ref_link}}) and a count of friends they brought ({{referrals}}), with a leaderboard',
      'New "Must join channel" block lets people continue only after joining your channel',
      'Approve join requests automatically and send people a private welcome when they ask to join',
    ],
  },
  {
    date: '2026-10-18',
    title: 'Look after your Telegram groups',
    tag: 'New',
    items: [
      'Add your bot to a group as an admin and it shows up on the new Groups page',
      'Greet newcomers, and optionally make them press a button to prove they are people',
      'Delete links, forwarded messages and blocked words; admins are never filtered',
      'Warnings that end in a 24-hour mute or removal, plus /rules, /warn, /mute and /ban for admins',
    ],
  },
  {
    date: '2026-10-18',
    title: 'Post to your Telegram channels',
    tag: 'New',
    items: [
      'Connect channels where your bot is an admin; private channels connect by themselves',
      'Write posts with a picture, link buttons and emoji vote buttons',
      'Post now, schedule for later, or repeat every day or week',
      'See votes and how many people clicked each link',
    ],
  },
  {
    date: '2026-10-18',
    title: 'Follow-ups and scheduled broadcasts',
    tag: 'New',
    items: [
      'New Wait block: pause a conversation and continue later, e.g. "Still interested?" a day after someone joins',
      'Schedule a broadcast for a later date and time',
      'Repeating broadcasts: send every day or every week until you cancel',
      'Broadcasts keep sending even if you close the page',
    ],
  },
  {
    date: '2026-10-18',
    title: 'Botsmith in Telegram',
    tag: 'New',
    items: [
      'Make bots by chatting with the Botsmith bot: send it a token from @BotFather and your bot goes live',
      '/mybots: switch bots on or off, see weekly stats, open the builder or inbox',
      'The builders open inside Telegram as a Mini App, and Telegram signs you in, no password needed',
      'Alerts about leads, payments and hand-offs arrive in your Botsmith chat',
      'Flow and Mini App builders now work on phones, with Add, Edit and Test at the bottom',
    ],
  },
  {
    date: '2026-10-15',
    title: 'Edit like you expect: Delete, undo and drag to reorder',
    tag: 'Improved',
    items: [
      'Flow builder: select blocks or arrows and press Delete; Shift-drag to select many',
      'Undo and redo everywhere (Ctrl/⌘+Z), plus copy, paste and duplicate (Ctrl/⌘+D)',
      'Drag blocks from the left panel onto the canvas, and "Tidy up" to line everything up',
      'Mini App builder: drag blocks and form fields into order, Delete removes the selected block',
      'Commands: drag into order (saved), click one and press Delete or Enter',
    ],
  },
  {
    date: '2026-10-14',
    title: 'Security update',
    tag: 'Fixed',
    items: ['Upgraded the server framework and patched dependencies flagged by a security scan'],
  },
  {
    date: '2026-10-14',
    title: '21 templates and honest pricing',
    tag: 'New',
    items: [
      '13 chat bot templates and 8 Mini App templates, with category filters',
      '"Use in your bot" opens a template in the builder, ready to test',
      'Pricing cards now list only what Botsmith does today',
      'The "Get notified" form on the home page now really saves your email',
    ],
  },
  {
    date: '2026-10-14',
    title: 'Account page and easier navigation',
    tag: 'New',
    items: [
      'New Account page: your details, plan and bot usage, change password, delete account',
      'The Botsmith logo takes you home from every page',
      'Site icon (favicon) added',
      'Bot limits follow your plan',
    ],
  },
  {
    date: '2026-10-14',
    title: 'Inbox, broadcasts and alerts',
    tag: 'New',
    items: [
      'Inbox: read every conversation and reply as yourself',
      '"Talk to a human" block pauses the bot so you can take over',
      'Broadcasts to everyone or to people with a tag',
      'Alerts in your own Telegram for new leads, hand-offs and Mini App orders',
      'New blocks: Tag person, Notify me, Send to webhook, Random split; keyword replies',
    ],
  },
  {
    date: '2026-10-14',
    title: 'Mini App builder',
    tag: 'New',
    items: [
      'Build pages that open inside Telegram: products, forms, goal bars, leaderboards',
      'Sell digital products for Telegram Stars right from the app',
      'Publishing adds an "Open app" button next to your bot\'s message box',
    ],
  },
  {
    date: '2026-10-14',
    title: 'Friendlier flow builder',
    tag: 'Improved',
    items: [
      'Test chat: try your bot right in the builder',
      'Starter templates, plain block names and "go to" pickers',
      'Keyboard buttons, pictures in messages, and the "/" command menu filled on publish',
    ],
  },
  {
    date: '2026-10-14',
    title: 'Live on Netlify and Supabase',
    tag: 'New',
    items: ['Botsmith is hosted online, so your bots run without your computer'],
  },
  {
    date: '2026-10-13',
    title: 'Visual flow builder',
    tag: 'New',
    items: [
      'Drag-and-drop canvas with messages, menus, questions, conditions, forms and Stars payments',
      'Submissions page with CSV export',
      'Webhooks now check Telegram\'s secret, so forged updates are rejected',
    ],
  },
];
