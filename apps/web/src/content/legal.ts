// Terms of service and privacy policy, shown on /terms and /privacy.
// Fill in LEGAL before launch: the person or company running Botsmith, a contact email and the governing law.
// Bump `updated` whenever the text changes, and tell users about big changes.

export const LEGAL = {
  operator: '[Your name or company name]',
  email: '[contact email]',
  country: '[country]',
  updated: '2026-10-20',
};

export interface LegalSection {
  heading: string;
  paragraphs: string[];
}

const { operator, email, country } = LEGAL;

export const TERMS: LegalSection[] = [
  {
    heading: 'About these terms',
    paragraphs: [
      `Botsmith is run by ${operator} ("we", "us"). These terms are the agreement between you and us when you use the Botsmith website, the Botsmith Telegram bot and the bots you build with them.`,
      'By creating an account or using Botsmith you agree to these terms and to our privacy policy. If you use Botsmith for a business, you agree on behalf of that business.',
    ],
  },
  {
    heading: 'Your account',
    paragraphs: [
      'You need to be at least 16 years old, or the age of digital consent where you live if that is higher.',
      'Give a real email address, keep your password to yourself, and tell us if you think someone else got into your account. You are responsible for what happens under your account.',
    ],
  },
  {
    heading: 'Your bots',
    paragraphs: [
      "You are responsible for your bots: what they say, what they sell and how they treat the people who use them. Your bots must follow Telegram's Terms of Service and bot rules and the laws that apply to you.",
      'The people who use your bots share their details with you. Tell them what you collect and why, in your own privacy notice, and only use their details for that.',
      'You must not use Botsmith for spam or unrequested mass messages, scams, phishing or collecting passwords, malware, selling illegal goods, harassment, content that sexualises minors, or content that breaks other people\'s rights.',
      'We may pause a bot or account that breaks these terms or puts Botsmith, Telegram or other people at risk. When we can, we will tell you first and explain why.',
    ],
  },
  {
    heading: 'Bot tokens',
    paragraphs: [
      'When you connect a bot you give us its token from @BotFather so we can run the bot for you. We keep tokens encrypted and use them only to run your bot. You can cut us off at any time by revoking the token in @BotFather.',
    ],
  },
  {
    heading: 'Plans and payments',
    paragraphs: [
      'The Free plan costs nothing. The Grow plan is billed monthly for the people who used your bots and the AI answers they got, as shown on the pricing page, plus a share of the sales your bots make on either plan.',
      'Payments to us are handled by Lemon Squeezy, which acts as the seller of record and adds any sales tax. Telegram Stars your bots earn go to your bot through Telegram; our share is added to your monthly bill.',
      "We will give you at least 30 days' notice before raising prices. You can cancel at any time and keep using what you've paid for until the end of the month. Usage already billed is not refunded unless the law says otherwise.",
    ],
  },
  {
    heading: 'AI answers',
    paragraphs: [
      'AI answers are written by an AI model and can be wrong. Check what your bot tells people, especially about prices, health, money or law.',
    ],
  },
  {
    heading: 'Your content',
    paragraphs: [
      'What you build stays yours. You allow us to store, copy and process it only as needed to run Botsmith for you. You can use our templates freely in your bots.',
    ],
  },
  {
    heading: 'Availability and liability',
    paragraphs: [
      'We work to keep Botsmith running, but it is provided "as is". Telegram and the other services we rely on can go down or change, and we cannot promise Botsmith will always be available or free of errors.',
      'As far as the law allows, we are not liable for lost profits, lost data or indirect damages, and our total liability is limited to what you paid us in the 12 months before the claim. Nothing here limits rights you have as a consumer that cannot be limited by law.',
    ],
  },
  {
    heading: 'Ending',
    paragraphs: [
      'You can delete your account at any time from the Account page; that also removes your bots and their data. We may close accounts that seriously or repeatedly break these terms.',
    ],
  },
  {
    heading: 'Changes and contact',
    paragraphs: [
      'We may update these terms. We will post the new version here and tell you about important changes before they apply. If you keep using Botsmith after that, the new terms apply.',
      `These terms are governed by the laws of ${country}. Questions: ${email}.`,
    ],
  },
];

export const PRIVACY: LegalSection[] = [
  {
    heading: 'Who we are',
    paragraphs: [
      `${operator} runs Botsmith and is responsible for the personal data of Botsmith account holders. You can reach us at ${email}.`,
      'For the people who use bots built on Botsmith, the bot owner decides what is collected and why. We process that data on the owner\'s behalf, only to run their bot.',
    ],
  },
  {
    heading: 'What we collect about you',
    paragraphs: [
      'Your email address and password (we only store a scrambled hash of the password), or your Telegram id and name if you sign in through Telegram.',
      'Your bots: their tokens (encrypted), flows, Mini Apps, settings and everything else you create.',
      'Billing: your plan and the customer and subscription ids from Lemon Squeezy. Card details go to Lemon Squeezy and never reach us.',
      'Usage: how many people used your bots, Stars earned and AI answers, so we can bill and warn you before limits.',
      'Security: the IP address of sign-in and sign-up attempts, kept for at most a day to stop password guessing.',
      'If you join the waiting list, your email address, used only to tell you about Botsmith.',
    ],
  },
  {
    heading: "What we process for your bots' users",
    paragraphs: [
      "Their Telegram id, name, username and language; the messages they send the bot and the bot's replies; answers, form submissions and quiz scores; payments and memberships; and which parts of the flow they reached, for your analytics.",
    ],
  },
  {
    heading: 'Why we use it',
    paragraphs: [
      'To run Botsmith and your bots (our contract with you), to keep accounts safe and prevent abuse (our legitimate interest), and to bill you and keep records the law requires.',
      'We do not sell personal data, show ads or use it to train AI models.',
    ],
  },
  {
    heading: 'Who we share it with',
    paragraphs: [
      'Only the services that help us run Botsmith, each bound to protect the data: Supabase (database), Netlify (hosting), Telegram (delivering your bots\' messages), Lemon Squeezy (payments) and Anthropic (AI answers, only for bots that use AI: the conversation is sent to write the reply).',
      'We may also share data when the law requires it, or to protect people from harm.',
      'Some of these services store data outside your country. Where that happens, they use safeguards such as the EU standard contractual clauses.',
    ],
  },
  {
    heading: 'How long we keep it',
    paragraphs: [
      'For as long as your account exists. Deleting your account deletes your bots and their data straight away; copies in backups disappear within 30 days. We keep billing records as long as tax law requires.',
    ],
  },
  {
    heading: 'Your rights',
    paragraphs: [
      `You can ask to see, correct, export or delete your data, or object to how we use it, by writing to ${email}. You can also complain to your data protection authority.`,
      "People who use a bot built on Botsmith should contact the bot's owner first. We help owners answer these requests.",
    ],
  },
  {
    heading: 'Cookies',
    paragraphs: [
      "We don't use advertising or tracking cookies. Your browser keeps your sign-in in local storage so you stay logged in, and a few preferences such as which tab you had open.",
    ],
  },
  {
    heading: 'Children',
    paragraphs: ['Botsmith accounts are not for people under 16.'],
  },
  {
    heading: 'Changes',
    paragraphs: ['We will post any changes here and tell you about important ones before they apply.'],
  },
];
