import en from '../../../../packages/shared/src/i18n/en.json';
import bn from '../../../../packages/shared/src/i18n/bn.json';
import { translator, type TextKey } from '../demo/locale';
import type { Locale } from '../../../../packages/shared/src/money';
const pairs = {
  month: ['Month', 'মাস'],
  allWallets: ['All wallets', 'সব ওয়ালেট'],
  walletSettings: ['Wallet settings', 'ওয়ালেট সেটিংস'],
  walletSettingsHint: [
    'Change the name, the bank or mobile service, the card or number, and the opening balance. Your balance updates as soon as you save.',
    'নাম, ব্যাংক বা মোবাইল ব্যাংকিং, কার্ড বা নম্বর আর শুরুর ব্যালান্স বদলান। সেভ করলেই ব্যালান্স ঠিক হয়ে যাবে।',
  ],
  saveChanges: ['Save changes', 'পরিবর্তন সেভ করুন'],
  nameAndProvider: ['Name and provider', 'নাম ও প্রতিষ্ঠান'],
  openingHint: [
    'The money this wallet held when you started. If you typed it wrong, fix it here; entries after it stay as they are.',
    'শুরুতে এই ওয়ালেটে যত টাকা ছিল। ভুল লিখে থাকলে এখানে ঠিক করুন; পরের এন্ট্রিগুলো যেমন আছে তেমনই থাকবে।',
  ],
  archiveHint: [
    'An empty wallet can be put away. It stays in your history.',
    'খালি ওয়ালেট সরিয়ে রাখা যায়। আগের হিসাবে সেটা থেকে যাবে।',
  ],
  settingsShort: ['Settings', 'সেটিংস'],
  walletsInSettings: ['Your wallets', 'আপনার ওয়ালেট'],
  walletsInSettingsHint: [
    'Rename a wallet, change its bank, card or number, or fix its opening balance.',
    'ওয়ালেটের নাম, ব্যাংক, কার্ড বা নম্বর বদলান, কিংবা শুরুর ব্যালান্স ঠিক করুন।',
  ],
  darkMode: ['Dark mode', 'ডার্ক মোড'],
  lightMode: ['Light mode', 'লাইট মোড'],
  addCashWallet: ['Add a cash wallet', 'হাতের টাকা ওয়ালেট যোগ করুন'],
  needWalletFirst: [
    'You have no wallet yet. Add one so this entry has a place to go.',
    'আপনার এখনো কোনো ওয়ালেট নেই। এন্ট্রিটা রাখার জন্য একটা ওয়ালেট যোগ করুন।',
  ],
  pickWallet: ['Choose a wallet', 'ওয়ালেট বেছে নিন'],
  pickCategory: ['Choose a category', 'ক্যাটাগরি বেছে নিন'],
  voiceBangla: ['Speak in Bangla', 'বাংলায় বলুন'],
  voiceBanglaHint: [
    'Tap the microphone and say it in Bangla: what, how much, and from which wallet.',
    'মাইকে চাপ দিয়ে বাংলায় বলুন: কী, কত টাকা, আর কোন ওয়ালেট থেকে।',
  ],
  trySaying: ['Try saying', 'এভাবে বলতে পারেন'],
  last7: ['Spending, last 7 days', 'গত ৭ দিনের খরচ'],
  savedMonth: ['Saved this month', 'এই মাসে জমেছে'],
  getStarted: ['Get set up in 3 steps', '৩ ধাপে শুরু করুন'],
  getStartedHint: [
    'Set it up once, then every taka stays in view.',
    'একবার সাজিয়ে নিন, তারপর প্রতিটা টাকার হিসাব চোখের সামনে।',
  ],
  stepWallet: ['Add cash, bKash, Nagad or a bank', 'হাতের টাকা, বিকাশ, নগদ বা ব্যাংক যোগ করুন'],
  stepEntry: ['Note your first income or expense', 'প্রথম আয় বা খরচ লিখুন'],
  stepBudget: ['Set a monthly budget', 'মাসের বাজেট ঠিক করুন'],
  upcoming: ['Coming up', 'সামনে যা দিতে হবে'],
  left: ['left', 'বাকি'],
  over: ['over', 'বেশি'],
  noWalletsYet: ['No wallets yet', 'এখনো কোনো ওয়ালেট নেই'],
  noWalletsHint: [
    'Add the places your money sits: cash, bKash, Nagad, bank.',
    'টাকা যেখানে থাকে সেগুলো যোগ করুন: হাতের টাকা, বিকাশ, নগদ, ব্যাংক।',
  ],
  emptyLedger: ['Nothing noted yet', 'এখনো কিছু লেখা হয়নি'],
  emptyLedgerHint: [
    'Every income and expense you note appears here, day by day.',
    'যা আয়-খরচ লিখবেন, দিন ধরে এখানে সাজানো থাকবে।',
  ],
  emptySpendHint: [
    'Note a few expenses and you’ll see where the money goes.',
    'কয়েকটা খরচ লিখলেই দেখবেন টাকা কোথায় যাচ্ছে।',
  ],
  addEntry: ['Add an entry', 'এন্ট্রি যোগ করুন'],
  setBudget: ['Set a budget', 'বাজেট ঠিক করুন'],
  noBudgetHint: [
    'Give each kind of spending a monthly limit and watch it fill.',
    'প্রতিটা খরচের খাতে মাসের সীমা দিন, কতটা খরচ হলো দেখতে পাবেন।',
  ],
  newItem: ['Add new', 'নতুন যোগ করুন'],
  net: ['Net', 'নিট'],
  allTypes: ['All', 'সব'],
  noUpcoming: ['Nothing due soon', 'শিগগির কিছু দিতে হবে না'],
  share: ['of spending', 'খরচের অংশ'],
  freePlan: ['You’re on the free plan', 'আপনি ফ্রি প্ল্যানে আছেন'],
  proBenefits: [
    'Unlimited wallets · voice entry · AI summaries · CSV export',
    'সীমাহীন ওয়ালেট · ভয়েস এন্ট্রি · AI সারাংশ · CSV ডাউনলোড',
  ],
  perMonth: ['/month', '/মাস'],
  dangerZone: ['Delete account', 'অ্যাকাউন্ট মুছে ফেলা'],
  yourCases: ['Your requests', 'আপনার অনুরোধ'],
  writeToUs: ['Write to us', 'আমাদের লিখুন'],
  details: ['Details', 'বিস্তারিত'],
  inHand: ['In hand, all wallets', 'সব মিলিয়ে হাতে আছে'],
  monthIncome: ['Income this month', 'এই মাসে আয়'],
  monthExpense: ['Spent this month', 'এই মাসে খরচ'],
  quickActions: ['Quick actions', 'দ্রুত কাজ'],
  debts: ['Loans', 'ধার-দেনা'],
  addWallet: ['Add wallet', 'ওয়ালেট যোগ করুন'],
  todayLedger: ['Today', 'আজকের হিসাব'],
  openLedger: ['Open ledger', 'খাতা খুলুন'],
  ledger: ['Ledger', 'খাতা'],
  walletsShort: ['Wallets', 'ওয়ালেট'],
  speak: ['Speak', 'বলুন'],
  askPrompt: ['Say or type an entry', 'বলুন বা লিখুন'],
  askExample: [
    'For example: breakfast 150, rickshaw 60',
    'যেমন: নাস্তা ১৫০, রিকশা ৬০',
  ],
  transferShort: ['Transfer', 'ট্রান্সফার'],
  searchFilter: ['Search and filter', 'খুঁজুন ও বাছাই করুন'],
  changePeriod: ['Change dates', 'সময় বদলান'],
  speakNaturally: ['Listening. Speak naturally.', 'শুনছি, স্বাভাবিকভাবে বলুন'],
  stopWhenDone: ['Tap stop when you finish', 'বলা শেষ হলে থামান'],
  stopListening: ['Stop listening', 'শোনা থামান'],
  closeVoice: ['Close voice entry', 'ভয়েস এন্ট্রি বন্ধ করুন'],
  understanding: ['Reading what you said…', 'আপনার কথা বুঝে নিচ্ছি…'],
  reviewTitle: ['Check before saving', 'খাতায় তোলার আগে দেখে নিন'],
  reviewHint: ['Tap any detail to change it.', 'যেকোনো ঘর ছুঁয়ে বদলাতে পারেন।'],
  amountMissing: [
    'Amount not heard. Type it.',
    'টাকার অংক শোনা যায়নি, লিখে দিন।',
  ],
  needsDetail: [
    'Choose the missing details to save.',
    'খালি ঘরগুলো পূরণ করলে খাতায় তোলা যাবে।',
  ],
  sayAgain: ['Say again', 'আবার বলুন'],
  saveEntries: ['Save to ledger', 'খাতায় তুলুন'],
  savedToLedger: ['Saved to your ledger', 'খাতায় উঠেছে'],
  typeInstead: ['Type instead', 'লিখে দিন'],
  removeEntry: ['Remove this entry', 'এই এন্ট্রি বাদ দিন'],
  nothingHeard: [
    'Nothing was heard. Try again close to the phone.',
    'কিছু শোনা যায়নি। ফোনের কাছে মুখ রেখে আবার বলুন।',
  ],
  noAmountFound: [
    'No amount found. Add the taka amount and try again.',
    'কোনো টাকার অংক পাওয়া যায়নি। টাকার অংকসহ আবার বলুন।',
  ],
  home: ['Home', 'হোম'],
  backToHome: ['Back to home', 'হোমে ফিরুন'],
  mobileReports: ['Reports', 'রিপোর্ট'],
  morning: ['Good morning,', 'শুভ সকাল,'],
  afternoon: ['Good afternoon,', 'শুভ দুপুর,'],
  evening: ['Good evening,', 'শুভ সন্ধ্যা,'],
  totalBalance: ['Total balance', 'মোট ব্যালেন্স'],
  totalIncome: ['Total income', 'মোট আয়'],
  totalExpense: ['Total expenses', 'মোট খরচ'],
  monthlySpending: ['This month’s spending', 'এই মাসের খরচের চিত্র'],
  noMonthlySpending: [
    'No expenses recorded this month.',
    'এই মাসে কোনো খরচ যোগ করা হয়নি।',
  ],
  otherSpending: ['Other', 'অন্যান্য'],
  showBalance: ['Show balance', 'ব্যালেন্স দেখান'],
  hideBalance: ['Hide balance', 'ব্যালেন্স লুকান'],
  balanceHidden: ['Balance hidden', 'ব্যালেন্স লুকানো আছে'],
  viewAll: ['View all', 'সব দেখুন'],
  voiceMode: ['Voice entry', 'ভয়েস দিয়ে এন্ট্রি'],
  textMode: ['Type entry', 'লিখে এন্ট্রি'],
  speakTransaction: ['Say your transaction', 'আপনার লেনদেন বলুন'],
  speechExample: [
    'For example: I spent 150 taka on lunch and 60 on transport.',
    'যেমন: দুপুরের খাবারে ১৫০ টাকা আর যাতায়াতে ৬০ টাকা খরচ করেছি।',
  ],
  listening: ['Listening…', 'শুনছি…'],
  assistantConsent: [
    'Send this text to the AI provider for suggestions',
    'পরামর্শের জন্য এই লেখা এআই প্রোভাইডারকে পাঠান',
  ],
  insightsConsent: [
    'Ask AI to summarize this month’s income and expense totals',
    'এই মাসের মোট আয় ও খরচের সারাংশ এআইকে জিজ্ঞাসা করুন',
  ],
  generated: ['AI-generated summary', 'এআই দিয়ে তৈরি সারাংশ'],
  checkout: ['Continue to secure checkout', 'নিরাপদ পেমেন্টে এগিয়ে যান'],
  publish: [
    'Publish this plan for checkout',
    'পেমেন্টের জন্য এই প্ল্যান প্রকাশ করুন',
  ],
  billingAddress: ['Billing address', 'বিলিং ঠিকানা'],
  billingCity: ['City', 'শহর'],
  phone: ['Mobile number', 'মোবাইল নম্বর'],
  providerSearch: ['Search providers', 'প্রোভাইডার খুঁজুন'],
  noProviders: ['No providers found.', 'কোনো প্রোভাইডার পাওয়া যায়নি।'],
  providerType: ['Provider type', 'প্রোভাইডারের ধরন'],
  allProviders: ['All providers', 'সব প্রোভাইডার'],
  cardLastFour: [
    'Card’s last 4 digits (optional)',
    'কার্ডের শেষ ৪ সংখ্যা (ঐচ্ছিক)',
  ],
  walletMobile: ['Mobile number (optional)', 'মোবাইল নম্বর (ঐচ্ছিক)'],
  bkashNumber: ['bKash number', 'বিকাশ নম্বর'],
  nagadNumber: ['Nagad number (optional)', 'নগদ নম্বর (ঐচ্ছিক)'],
  bkashNumberRequired: [
    'Enter the bKash number for this wallet.',
    'এই ওয়ালেটের বিকাশ নম্বর দিন।',
  ],
  editWallet: ['Edit wallet details', 'ওয়ালেটের তথ্য সম্পাদনা করুন'],
  editProvider: ['Edit provider', 'প্রোভাইডার সম্পাদনা করুন'],
  editCategory: ['Edit category', 'ক্যাটাগরি সম্পাদনা করুন'],
  logoHint: [
    'PNG, JPG or WebP, up to 70 KB.',
    'PNG, JPG বা WebP, সর্বোচ্চ ৭০ কেবি।',
  ],
  providerCatalogHint: [
    'Add each bank or mobile wallet as its own provider with a name and logo.',
    'প্রতিটি ব্যাংক বা মোবাইল ওয়ালেট আলাদা নামে ও লোগোসহ যোগ করুন।',
  ],
  paymentHistory: ['Payment history', 'পেমেন্টের ইতিহাস'],
  pendingPayment: ['Pending confirmation', 'নিশ্চিতকরণের অপেক্ষায়'],
  refunded: ['Refunded', 'ফেরত দেওয়া হয়েছে'],
  renewal: [
    '30 days of Pro access. Renew manually when needed.',
    '৩০ দিনের প্রো সুবিধা। প্রয়োজন হলে নিজে নবায়ন করুন।',
  ],
  requestDeletion: ['Request account deletion', 'অ্যাকাউন্ট মোছার অনুরোধ করুন'],
  deletionPending: [
    'Account deletion request received',
    'অ্যাকাউন্ট মোছার অনুরোধ জমা হয়েছে',
  ],
  deletionConfirm: [
    'I confirm I want to request account deletion',
    'আমি অ্যাকাউন্ট মোছার অনুরোধ করতে চাই',
  ],
  loadMore: ['Load older entries', 'পুরোনো লেনদেন দেখুন'],
  applyFilters: ['Apply filters', 'ফিল্টার প্রয়োগ করুন'],
  stepUp: [
    'Verify your authenticator again before making this change.',
    'এই পরিবর্তনের আগে আবার অথেন্টিকেটর যাচাই করুন।',
  ],
  spendingByCategory: ['Expenses by category', 'ক্যাটাগরি অনুযায়ী খরচ'],
  setup: [
    'Connect Supabase to start TakaFlow',
    'TakaFlow চালু করতে Supabase যুক্ত করুন',
  ],
  signOut: ['Sign out', 'লগ আউট'],
  login: ['Sign in', 'লগ ইন'],
  password: ['Password', 'পাসওয়ার্ড'],
  verifyEmail: ['Verify your email', 'ইমেইল যাচাই করুন'],
  verifyEmailHint: [
    'Enter the six-digit code sent to this address.',
    'এই ঠিকানায় পাঠানো ছয় সংখ্যার কোডটি দিন।',
  ],
  invalidEmailCode: [
    'This code is invalid or expired. Check it or request a new code.',
    'কোডটি ভুল বা মেয়াদ শেষ। কোডটি যাচাই করুন অথবা নতুন কোড নিন।',
  ],
  emailCodeResent: [
    'If this address is awaiting verification, a new code has been sent.',
    'এই ঠিকানার যাচাই বাকি থাকলে নতুন কোড পাঠানো হয়েছে।',
  ],
  emailCodeRate: [
    'Too many requests. Wait a moment and try again.',
    'অনেকবার চেষ্টা করা হয়েছে। একটু অপেক্ষা করে আবার চেষ্টা করুন।',
  ],
  resendEmailCode: ['Resend code', 'আবার কোড পাঠান'],
  seconds: ['seconds', 'সেকেন্ড'],
  resendIn: ['Resend available in', 'নতুন কোড নিতে অপেক্ষা করুন'],
  authLoginHint: [
    'Enter your email and password to open your workspace.',
    'আপনার ওয়ার্কস্পেস খুলতে ইমেইল ও পাসওয়ার্ড দিন।',
  ],
  authSignupHint: [
    'Create an account to start tracking your finances.',
    'নিজের হিসাব রাখা শুরু করতে অ্যাকাউন্ট তৈরি করুন।',
  ],
  authRecoveryHint: [
    'We’ll email you a link to reset your password.',
    'পাসওয়ার্ড বদলানোর লিংক ইমেইলে পাঠানো হবে।',
  ],
  authPasswordHint: [
    'Choose a new password with at least 8 characters.',
    'কমপক্ষে ৮ অক্ষরের নতুন পাসওয়ার্ড বেছে নিন।',
  ],
  authMfaHint: [
    'Enter the code from your authenticator app.',
    'অথেন্টিকেটর অ্যাপ থেকে কোডটি দিন।',
  ],
  authMfaSetupHint: [
    'Set up your authenticator app to verify operator access.',
    'অ্যাডমিন অ্যাক্সেস যাচাই করতে অথেন্টিকেটর অ্যাপ সেট আপ করুন।',
  ],
  forgotPassword: ['Forgot password?', 'পাসওয়ার্ড ভুলে গেছেন?'],
  noAccount: ['New to TakaFlow?', 'TakaFlow-তে নতুন?'],
  haveAccount: ['Already have an account?', 'আগেই অ্যাকাউন্ট আছে?'],
  backToSignIn: ['Back to sign in', 'লগইনে ফিরুন'],
  authOr: ['or', 'অথবা'],
  newPassword: ['New password', 'নতুন পাসওয়ার্ড'],
  recovery: ['Send recovery email', 'রিকভারি ইমেইল পাঠান'],
  checkEmail: ['Check your email to continue.', 'এগিয়ে যেতে ইমেইল দেখুন।'],
  authError: [
    'Could not complete authentication. Check your details and try again.',
    'পরিচয় যাচাই সম্পন্ন হয়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।',
  ],
  save: ['Save', 'সংরক্ষণ করুন'],
  done: ['Saved.', 'সংরক্ষিত হয়েছে।'],
  retry: ['Retry', 'আবার চেষ্টা করুন'],
  mfa: ['Authenticator verification', 'অথেন্টিকেটর যাচাই'],
  enroll: ['Set up authenticator', 'অথেন্টিকেটর সেট করুন'],
  verify: ['Verify code', 'কোড যাচাই করুন'],
  otp: ['Six-digit code', 'ছয় সংখ্যার কোড'],
  history: ['Recent activity', 'সাম্প্রতিক কার্যক্রম'],
  reverse: ['Reverse entry', 'লেনদেন রিভার্স করুন'],
  correct: ['Correct entry', 'লেনদেন সংশোধন করুন'],
  adjustment: ['Balance adjustment', 'স্থিতি সমন্বয়'],
  lend: ['Lend', 'ধার দিন'],
  borrow: ['Borrow', 'ধার নিন'],
  collect: ['Collect repayment', 'ধার ফেরত নিন'],
  repay: ['Repay debt', 'ঋণ পরিশোধ করুন'],
  counterparty: ['Person or organization', 'ব্যক্তি বা প্রতিষ্ঠান'],
  recurring: ['Recurring', 'পুনরাবৃত্তি'],
  weekly: ['Weekly', 'সাপ্তাহিক'],
  monthly: ['Monthly', 'মাসিক'],
  cadence: ['Schedule', 'সময়সূচি'],
  due: ['Due for review', 'যাচাইয়ের অপেক্ষায়'],
  allocate: ['Set aside funds', 'সঞ্চয় বরাদ্দ করুন'],
  reportRange: ['Show totals', 'মোট দেখুন'],
  from: ['From', 'শুরু'],
  to: ['To', 'শেষ'],
  download: ['Download ledger CSV', 'লেনদেনের CSV ডাউনলোড'],
  offlineSave: ['Keep draft on this device', 'এই ডিভাইসে খসড়া রাখুন'],
  offlineRestore: ['Restore local draft', 'স্থানীয় খসড়া খুলুন'],
  offlineSaved: [
    'Draft saved on this device. Review and submit it when online.',
    'খসড়া এই ডিভাইসে রাখা হয়েছে। অনলাইনে যাচাই করে জমা দিন।',
  ],
  reviewNeeded: [
    'Review each row and select a wallet and category before posting.',
    'সংরক্ষণের আগে প্রতিটি সারি যাচাই করে ওয়ালেট ও ক্যাটাগরি বেছে নিন।',
  ],
  post: ['Post reviewed entries', 'যাচাইকৃত লেনদেন সংরক্ষণ'],
  parse: ['Prepare draft', 'খসড়া তৈরি করুন'],
  speechUnavailable: [
    'Speech recognition is unavailable. You can type the transaction.',
    'ভয়েস ইনপুট চালু নেই। লেনদেন লিখে দিন।',
  ],
  speechError: [
    'Speech recognition failed. Try again or type the transaction.',
    'কণ্ঠস্বর বোঝা যায়নি। আবার চেষ্টা করুন বা লিখুন।',
  ],
  insight: ['Income and expenses from your ledger', 'আপনার লেজারের আয় ও খরচ'],
  noRecords: ['No records yet', 'এখনো কোনো তথ্য নেই'],
  access: ['Access until', 'সুবিধার মেয়াদ'],
  name: ['Name', 'নাম'],
  reason: ['Reason', 'কারণ'],
  message: ['Message', 'বার্তা'],
  code: ['Code', 'কোড'],
  account: ['Account', 'অ্যাকাউন্ট'],
  settings: ['Settings', 'সেটিংস'],
  unavailable: [
    'The request could not be completed. Try again.',
    'কাজটি সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।',
  ],
  invalid: ['Check the entered values.', 'দেওয়া তথ্য যাচাই করুন।'],
  permission: [
    'This account does not have access.',
    'এই অ্যাকাউন্টের অনুমতি নেই।',
  ],
  conflict: [
    'Record changed. Refresh before trying again.',
    'তথ্য বদলেছে। আবার চেষ্টার আগে রিফ্রেশ করুন।',
  ],
  unknownCode: ['This code is unavailable.', 'এই কোড ব্যবহার করা যাচ্ছে না।'],
  opening_balance: ['Opening balance', 'প্রারম্ভিক স্থিতি'],
  reversal: ['Reversal', 'রিভার্সাল'],
  receivable: ['Receivable', 'পাওনা'],
  payable: ['Payable', 'দেনা'],
  notifications: ['Reminders', 'অনুস্মারক'],
  budgetAlert: ['Budget limit reached', 'বাজেটের সীমা পৌঁছেছে'],
  refresh: ['Refresh', 'রিফ্রেশ'],
  savedEntries: ['Entries posted.', 'লেনদেন সংরক্ষিত হয়েছে।'],
  useCode: ['Redeem a code', 'কোড ব্যবহার করুন'],
  kinds: ['Transaction type', 'লেনদেনের ধরন'],
  platform: ['Platform', 'প্ল্যাটফর্ম'],
  subscriptions: ['Subscriptions', 'সাবস্ক্রিপশন'],
} as const;
export function liveCopy(locale: Locale) {
  return {
    l: (key: keyof typeof pairs) => pairs[key][locale === 'bn' ? 1 : 0],
    t: translator(locale),
    b: (key: keyof typeof en) => (locale === 'bn' ? bn : en)[key],
  };
}
export type Copy = ReturnType<typeof liveCopy>;
export function localError(error: unknown, c: Copy) {
  const code = error instanceof Error ? error.message : '';
  switch (code) {
    case 'BKASH_NUMBER_REQUIRED':
      return c.l('bkashNumberRequired');
    case 'STEP_UP_REQUIRED':
      return c.l('stepUp');
    case 'INVALID_FIELDS':
    case 'INVALID_AMOUNT':
    case 'AMOUNT_OUT_OF_RANGE':
    case 'INVALID_DATE':
      return c.l('invalid');
    case 'PERMISSION_DENIED':
    case 'MFA_REQUIRED':
    case 'ACCOUNT_UNAVAILABLE':
      return c.l('permission');
    case 'REVISION_CONFLICT':
    case 'IDEMPOTENCY_CONFLICT':
      return c.l('conflict');
    case 'CODE_UNAVAILABLE':
      return c.l('unknownCode');
  }
  if (
    ['REASON_REQUIRED', 'DUPLICATE_NAME', 'PROVIDER_UNAVAILABLE'].includes(code)
  )
    return c.t(('error.' + code) as TextKey);
  return c.l('unavailable');
}
