import type { UILanguage } from "./types";

export interface Translations {
  appName: string;
  newChat: string;
  searchHistory: string;
  settings: string;
  backToChat: string;
  noConversations: string;
  noMatchingConversations: string;
  today: string;
  yesterday: string;
  previous7Days: string;
  older: string;
  deleteChat: string;
  renameChat: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  composerPlaceholder: string;
  composerListening: string;
  composerTranscribing: string;
  webSearch: string;
  webSearchOn: string;
  attachFile: string;
  voiceInput: string;
  stopRecording: string;
  sendMessage: string;
  stopGenerating: string;
  thinking: string;
  searchingWeb: string;
  sources: string;
  copy: string;
  copied: string;
  readAloud: string;
  stopSpeaking: string;
  regenerate: string;
  disclaimer: string;
  clearHistory: string;
  clearHistoryConfirm: string;
  exportChats: string;
  importChats: string;
  importSuccess: string;
  importFailed: string;
  cancel: string;
  confirmDelete: string;
  save: string;
  saved: string;
  settingsTitle: string;
  settingsSubtitle: string;
  languageSection: string;
  interfaceLanguage: string;
  interfaceLanguageDesc: string;
  responseLanguage: string;
  responseLanguageDesc: string;
  autoMatch: string;
  english: string;
  amharic: string;
  intelligenceSection: string;
  assistantModel: string;
  assistantModelDesc: string;
  modelBalanced: string;
  modelBalancedDesc: string;
  modelFast: string;
  modelFastDesc: string;
  reasoningDepth: string;
  reasoningDepthDesc: string;
  defaultWebSearch: string;
  defaultWebSearchDesc: string;
  voiceSection: string;
  voiceSelection: string;
  voiceSelectionDesc: string;
  autoReadResponses: string;
  autoReadResponsesDesc: string;
  testVoice: string;
  testVoicePhrase: string;
  personalizationSection: string;
  customInstructions: string;
  customInstructionsDesc: string;
  customInstructionsPlaceholder: string;
  storageSection: string;
  storageDesc: string;
  conversationsCount: string;
  messagesCount: string;
  history: string;
  chat: string;
  dropFilesHint: string;
  fileTooLarge: string;
  unsupportedFile: string;
  micDenied: string;
  prompts: Array<{
    title: string;
    subtitle: string;
    prompt: string;
    webSearch?: boolean;
  }>;
  errorPrefix: string;
  retry: string;
  attached: string;
  voiceMode: string;
  endVoice: string;
  interrupt: string;
  sendNow: string;
  voiceListening: string;
  voiceSpeakHint: string;
  voiceTranscribing: string;
  voiceThinking: string;
  voiceSpeaking: string;
  voiceMutedLabel: string;
  voiceVolume: string;
  muteVoice: string;
  unmuteVoice: string;
  tapToInterrupt: string;
  voiceReadyHint: string;
  voiceResumeListening: string;
  maleVoice: string;
  femaleVoice: string;
  talkWithDawit: string;
  uploadImage: string;
  uploadFilePdf: string;
  profileSection: string;
  profileSubtitle: string;
  displayName: string;
  displayNamePlaceholder: string;
  profileBio: string;
  profileBioPlaceholder: string;
  localWorkspace: string;
  chatHistory: string;
  greetingTag: string;
  voiceConnecting: string;
  voiceLiveHint: string;
  youLabel: string;
  modeLabel: string;
  modeAssistant: string;
  modeAssistantDesc: string;
  modeEngineer: string;
  modeEngineerShort: string;
  modeEngineerDesc: string;
  engineerWelcomeSubtitle: string;
  engineerPlaceholder: string;
  engineerPrompts: Array<{
    title: string;
    subtitle: string;
    prompt: string;
    webSearch?: boolean;
  }>;
}

const en: Translations = {
  appName: "DAWIT AI",
  newChat: "New chat",
  searchHistory: "Search chats...",
  settings: "Settings",
  backToChat: "Back to chat",
  noConversations: "No conversations yet",
  noMatchingConversations: "No matching chats",
  today: "Today",
  yesterday: "Yesterday",
  previous7Days: "Previous 7 days",
  older: "Older",
  deleteChat: "Delete chat",
  renameChat: "Rename",
  welcomeTitle: "Hello, I'm Dawit AI",
  welcomeSubtitle:
    "My name is Dawit AI — your multilingual voice and chat assistant for Amharic, English, and global languages, with vision, PDFs, coding, and live web search.",
  composerPlaceholder: "Message Dawit AI... (አማርኛ, English, or any language)",
  composerListening: "Listening... tap stop when finished",
  composerTranscribing: "Transcribing your voice...",
  webSearch: "Web search",
  webSearchOn: "Search on",
  attachFile: "Attach image, PDF, or file",
  voiceInput: "Voice input",
  stopRecording: "Stop recording",
  sendMessage: "Send message",
  stopGenerating: "Stop generating",
  thinking: "Thinking...",
  searchingWeb: "Searching the web...",
  sources: "Sources",
  copy: "Copy",
  copied: "Copied",
  readAloud: "Read aloud",
  stopSpeaking: "Stop",
  regenerate: "Regenerate",
  disclaimer:
    "Conversations are saved on this device. Responses can contain mistakes—verify critical facts.",
  clearHistory: "Clear all chats",
  clearHistoryConfirm:
    "Delete every saved conversation on this device? This cannot be undone.",
  exportChats: "Export backup",
  importChats: "Import backup",
  importSuccess: "Conversations imported.",
  importFailed: "Could not read backup file.",
  cancel: "Cancel",
  confirmDelete: "Delete",
  save: "Save",
  saved: "Saved",
  settingsTitle: "Settings",
  settingsSubtitle:
    "Personalize language, intelligence, voice playback, and saved history.",
  languageSection: "Language",
  interfaceLanguage: "Interface language",
  interfaceLanguageDesc: "Choose the language for buttons, menus, and navigation.",
  responseLanguage: "Reply language",
  responseLanguageDesc:
    "Auto-match detects Amharic, English, Arabic, French, Spanish, German, Chinese, Japanese, Korean, and more.",
  autoMatch: "Auto-match",
  english: "English",
  amharic: "አማርኛ (Amharic)",
  intelligenceSection: "Intelligence & Search",
  assistantModel: "Model",
  assistantModelDesc: "Choose speed versus deeper reasoning and multimodal analysis.",
  modelBalanced: "Balanced (Helium)",
  modelBalancedDesc: "Best for everyday chat, Amharic, vision, PDFs, and web search.",
  modelFast: "Fast (Flash Lite)",
  modelFastDesc: "Lowest latency for quick questions and drafting.",
  reasoningDepth: "Reasoning depth",
  reasoningDepthDesc: "Control how deeply the assistant thinks before answering.",
  defaultWebSearch: "Search the web by default",
  defaultWebSearchDesc:
    "Start every new chat with live internet search turned on.",
  voiceSection: "Voice & Speech",
  voiceSelection: "Assistant voice",
  voiceSelectionDesc: "Voice used when reading English and Amharic answers aloud.",
  autoReadResponses: "Auto-read replies",
  autoReadResponsesDesc:
    "Automatically play spoken audio after each assistant reply finishes.",
  testVoice: "Preview voice",
  testVoicePhrase: "Hello, I am Dawit AI. How can I help you today?",
  personalizationSection: "Personalization",
  customInstructions: "Custom instructions",
  customInstructionsDesc:
    "Tell Dawit AI about your tone, role, or formatting preferences.",
  customInstructionsPlaceholder:
    "Example: Keep explanations practical and concise. Use bullet points for steps.",
  storageSection: "History & Backup",
  storageDesc:
    "Your conversations and preferences stay stored privately in this browser.",
  conversationsCount: "conversations",
  messagesCount: "messages",
  history: "History",
  chat: "Chat",
  dropFilesHint: "Drop images, PDFs, or text files to attach",
  fileTooLarge: "File is too large (max 10 MB).",
  unsupportedFile: "Supported files: images, PDF, TXT, MD, CSV, JSON, and code files.",
  micDenied: "Microphone access was denied. Check browser permissions and try again.",
  prompts: [
    {
      title: "Explain a topic clearly",
      subtitle: "Break down complex ideas in simple English or አማርኛ",
      prompt: "Explain how solar panels work in simple terms with key advantages.",
    },
    {
      title: "Write in Amharic",
      subtitle: "Draft a polite email or announcement in አማርኛ",
      prompt: "ለስራ ባልደረቦቼ የሳምንቱን ስብሰባ የሚያሳውቅ አጭርና ትህትና ያለው ኢሜል በአማርኛ ጻፍልኝ።",
    },
    {
      title: "Search live news",
      subtitle: "Get up-to-date facts grounded with web sources",
      prompt: "What are the major global technology headlines today?",
      webSearch: true,
    },
    {
      title: "Plan my week",
      subtitle: "Build a focused study or work schedule",
      prompt: "Help me build a balanced 5-day productivity routine with deep work blocks.",
    },
  ],
  errorPrefix: "Error",
  retry: "Retry",
  attached: "attached",
  voiceMode: "Voice chat",
  endVoice: "End voice",
  interrupt: "Interrupt",
  sendNow: "Send now",
  voiceListening: "Listening...",
  voiceSpeakHint: "Speak in English or Amharic — pauses send automatically",
  voiceTranscribing: "Understanding your voice...",
  voiceThinking: "Thinking...",
  voiceSpeaking: "Speaking...",
  voiceMutedLabel: "Voice muted",
  voiceVolume: "Voice volume",
  muteVoice: "Mute voice",
  unmuteVoice: "Unmute voice",
  tapToInterrupt: "Tap to interrupt & speak",
  voiceReadyHint: "Voice conversation stays active until you end it",
  voiceResumeListening: "Tap to speak",
  maleVoice: "Male",
  femaleVoice: "Female",
  talkWithDawit: "Talk with Dawit AI",
  uploadImage: "Upload image",
  uploadFilePdf: "Attach PDF or file",
  profileSection: "User Profile",
  profileSubtitle: "Customize how your name appears inside DAWIT AI.",
  displayName: "Display name",
  displayNamePlaceholder: "Enter your name",
  profileBio: "Role or note",
  profileBioPlaceholder: "Example: Student, developer, designer...",
  localWorkspace: "Personal workspace",
  chatHistory: "Chat History",
  greetingTag: "Voice & Multimodal Intelligence",
  voiceConnecting: "Connecting live...",
  voiceLiveHint: "Speak naturally — Dawit replies live word-for-word",
  youLabel: "You",
  modeLabel: "Assistant mode",
  modeAssistant: "Standard Assistant",
  modeAssistantDesc: "Everyday chat, research, translation, voice, and files.",
  modeEngineer: "Engineer Pro",
  modeEngineerShort: "Engineer",
  modeEngineerDesc:
    "Senior software architect mode: deep reasoning, full project structures, debugging, and security reviews.",
  engineerWelcomeSubtitle:
    "Ultra Pro Software Engineer Mode active — full-stack architecture, complete project structures, root-cause debugging, security audits, and coding help in English or አማርኛ.",
  engineerPlaceholder:
    "Describe an app, paste a stack trace, or ask about code... (English / አማርኛ)",
  engineerPrompts: [
    {
      title: "Architect a full-stack app",
      subtitle: "Folder structure, stack, schema, API & setup steps",
      prompt:
        "Design a complete full-stack inventory and sales management system for a small shop. Include the architecture, best tech stack, database schema, folder structure, key API endpoints, security practices, and setup commands.",
    },
    {
      title: "Debug an error or bug",
      subtitle: "Find root causes and fix issues cleanly",
      prompt:
        "I have a bug in my web application. Help me follow a structured root-cause debugging process and explain what logs, stack trace, or code files I should share with you first.",
    },
    {
      title: "Security & code review",
      subtitle: "Catch vulnerabilities, bottlenecks, and bad patterns",
      prompt:
        "Give me a senior-level security and code quality checklist for a Node.js + React + database app before deploying it to production.",
    },
    {
      title: "Learn coding in Amharic",
      subtitle: "Understand APIs, databases & architecture simply",
      prompt:
        "Backend API, Frontend እና Database እንዴት አብረው እንደሚሰሩ በቀላል አማርኛ ከትንሽ ምሳሌ ጋር አብራራልኝ።",
    },
  ],
};

const am: Translations = {
  appName: "DAWIT AI",
  newChat: "አዲስ ውይይት",
  searchHistory: "ውይይቶችን ፈልግ...",
  settings: "ቅንብሮች",
  backToChat: "ወደ ውይይት ተመለስ",
  noConversations: "እስካሁን ውይይቶች የሉም",
  noMatchingConversations: "የሚዛመድ ውይይት አልተገኘም",
  today: "ዛሬ",
  yesterday: "ትናንት",
  previous7Days: "ያለፉት 7 ቀናት",
  older: "ቀደም ያሉ",
  deleteChat: "ውይይት ሰርዝ",
  renameChat: "ስም ቀይር",
  welcomeTitle: "ሰላም፣ እኔ ዳዊት AI ነኝ",
  welcomeSubtitle:
    "ስሜ ዳዊት AI ነው። በአማርኛ፣ በእንግሊዝኛ ወይም በማንኛውም ቋንቋ ጠይቀኝ። ምስል፣ PDF ወይም ፋይል አያይዝ፣ በድምጽ ተናገር፣ ወይም ኢንተርኔት ላይ ፈልግ።",
  composerPlaceholder: "ለ Dawit AI መልዕክት ጻፍ... (አማርኛ, English, ወይም ሌላ ቋንቋ)",
  composerListening: "በማዳመጥ ላይ... ሲጨርሱ አቁም የሚለውን ይጫኑ",
  composerTranscribing: "ድምጽህ ወደ ጽሁፍ እየተቀየረ ነው...",
  webSearch: "የድር ፍለጋ",
  webSearchOn: "ፍለጋ በርቷል",
  attachFile: "ምስል፣ PDF ወይም ፋይል አያይዝ",
  voiceInput: "በድምጽ ጻፍ",
  stopRecording: "መቅዳት አቁም",
  sendMessage: "መልዕክት ላክ",
  stopGenerating: "ማመንጨት አቁም",
  thinking: "በማሰብ ላይ...",
  searchingWeb: "ኢንተርኔት ላይ በመፈለግ ላይ...",
  sources: "ምንጮች",
  copy: "ቅዳ",
  copied: "ተቀድቷል",
  readAloud: "በድምጽ አንብብ",
  stopSpeaking: "አቁም",
  regenerate: "እንደገና ፍጠር",
  disclaimer:
    "ውይይቶች በዚህ መሳሪያ ላይ ይቀመጣሉ። ምላሾች ስህተት ሊኖራቸው ስለሚችል አስፈላጊ መረጃዎችን ያረጋግጡ።",
  clearHistory: "ሁሉንም ውይይቶች ሰርዝ",
  clearHistoryConfirm:
    "በዚህ መሳሪያ የተቀመጡ ሁሉንም ውይይቶች መሰረዝ ይፈልጋሉ? ይህን መመለስ አይቻልም።",
  exportChats: "ምትኬ አውርድ",
  importChats: "ምትኬ አስገባ",
  importSuccess: "ውይይቶች በተሳካ ሁኔታ ገብተዋል።",
  importFailed: "የምትኬ ፋይሉን ማንበብ አልተቻለም።",
  cancel: "ሰርዝ",
  confirmDelete: "አጥፋ",
  save: "አስቀምጥ",
  saved: "ተቀምጧል",
  settingsTitle: "ቅንብሮች",
  settingsSubtitle: "ቋንቋ፣ ሞዴል፣ የድምጽ ንባብ እና የውይይት ታሪክን ያስተካክሉ።",
  languageSection: "ቋንቋ",
  interfaceLanguage: "የመተግበሪያ ቋንቋ",
  interfaceLanguageDesc: "ለአዝራሮች፣ ምናሌዎች እና መመሪያዎች የሚሆን ቋንቋ ይምረጡ።",
  responseLanguage: "የምላሽ ቋንቋ",
  responseLanguageDesc:
    "በራስ-ሰር አዛምድ አማርኛ፣ እንግሊዝኛ፣ አረብኛ፣ ፈረንሳይኛ፣ ስፓኒሽ፣ ጀርመንኛ፣ ቻይንኛ፣ ጃፓንኛ፣ ኮሪያኛ እና ሌሎች ቋንቋዎችን ይለያል።",
  autoMatch: "በራስ-ሰር አዛምድ",
  english: "English",
  amharic: "አማርኛ",
  intelligenceSection: "ብልህነት እና ፍለጋ",
  assistantModel: "ሞዴል",
  assistantModelDesc: "ፍጥነትን ወይም ጥልቅ ትንተናን ይምረጡ።",
  modelBalanced: "ሚዛናዊ (Helium)",
  modelBalancedDesc: "ለዕለታዊ ውይይት፣ አማርኛ፣ ምስል፣ PDF እና የድር ፍለጋ ምርጥ።",
  modelFast: "ፈጣን (Flash Lite)",
  modelFastDesc: "ለፈጣን ጥያቄዎች እና አጫጭር ጽሁፎች።",
  reasoningDepth: "የማሰብ ጥልቀት",
  reasoningDepthDesc: "ምላሽ ከመስጠቱ በፊት ምን ያህል በጥልቀት እንደሚያስብ ያስተካክሉ።",
  defaultWebSearch: "የድር ፍለጋ በነባሪነት ይብራ",
  defaultWebSearchDesc: "አዲስ ውይይት ሲጀመር የኢንተርኔት ፍለጋ በራስ-ሰር እንዲበራ ያደርጋል።",
  voiceSection: "ድምጽ እና ንግግር",
  voiceSelection: "የረዳት ድምጽ",
  voiceSelectionDesc: "ምላሾችን በአማርኛ እና በእንግሊዝኛ ለማንበብ የሚያገለግል ድምጽ።",
  autoReadResponses: "ምላሾችን በራስ-ሰር አንብብ",
  autoReadResponsesDesc: "እያንዳንዱ ምላሽ ሲያልቅ በራስ-ሰር በድምጽ እንዲነበብ ያደርጋል።",
  testVoice: "ድምጽ ሞክር",
  testVoicePhrase: "ሰላም! እኔ ዳዊት AI ነኝ። እንዴት ልርዳህ?",
  personalizationSection: "የግል ማስተካከያ",
  customInstructions: "ልዩ መመሪያዎች",
  customInstructionsDesc: "የምላሽ ዘይቤ ወይም የአቀራረብ ምርጫዎችዎን ይጻፉ።",
  customInstructionsPlaceholder:
    "ምሳሌ፡ ማብራሪያዎችን በአጭር እና ግልጽ በሆነ መንገድ በነጥብ አቅርብ።",
  storageSection: "ታሪክ እና ምትኬ",
  storageDesc: "ውይይቶችዎ እና ቅንብሮችዎ በዚህ ብራውዘር ውስጥ በደህንነት ይቀመጣሉ።",
  conversationsCount: "ውይይቶች",
  messagesCount: "መልዕክቶች",
  history: "ታሪክ",
  chat: "ውይይት",
  dropFilesHint: "ምስሎችን፣ PDF ወይም ጽሁፍ ፋይሎችን እዚህ ያስቀምጡ",
  fileTooLarge: "ፋይሉ በጣም ትልቅ ነው (ከፍተኛው 10 MB)።",
  unsupportedFile: "የሚደገፉ ፋይሎች፡ ምስሎች፣ PDF፣ TXT፣ MD፣ CSV፣ JSON እና የኮድ ፋይሎች።",
  micDenied: "የማይክሮፎን ፈቃድ ተከልክሏል። የብራውዘር ፈቃድዎን ያረጋግጡ።",
  prompts: [
    {
      title: "ርዕስን በግልጽ አብራራ",
      subtitle: "ውስብስብ ሀሳቦችን በቀላል አማርኛ ወይም እንግሊዝኛ",
      prompt: "የፀሐይ ኃይል (ሶላር ፓነል) እንዴት እንደሚሰራ እና ዋና ጥቅሞቹን በቀላል አማርኛ አብራራልኝ።",
    },
    {
      title: "የስራ ኢሜል ጻፍ",
      subtitle: "ትህትና ያለው መልዕክት በአማርኛ ወይም እንግሊዝኛ",
      prompt: "ለስራ ባልደረቦቼ የሳምንቱን ስብሰባ የሚያሳውቅ አጭርና ትህትና ያለው ኢሜል በአማርኛ ጻፍልኝ።",
    },
    {
      title: "የቅርብ ጊዜ ዜና ፈልግ",
      subtitle: "ከድር ምንጮች ጋር ወቅታዊ መረጃ አግኝ",
      prompt: "ዛሬ በዓለም ላይ ያሉ ዋና የቴክኖሎጂ ዜናዎች ምንድናቸው?",
      webSearch: true,
    },
    {
      title: "ሳምንታዊ እቅድ አዘጋጅ",
      subtitle: "የጥናት ወይም የስራ መርሐግብር ገንባ",
      prompt: "ውጤታማ የሆነ የ5 ቀን የስራ እና የእረፍት እቅድ እንዳዘጋጅ እርዳኝ።",
    },
  ],
  errorPrefix: "ስህተት",
  retry: "እንደገና ሞክር",
  attached: "ተያይዟል",
  voiceMode: "የድምጽ ውይይት",
  endVoice: "ድምጽ ጨርስ",
  interrupt: "አቋርጥ",
  sendNow: "አሁን ላክ",
  voiceListening: "በማዳመጥ ላይ...",
  voiceSpeakHint: "በአማርኛ ወይም በእንግሊዝኛ ይናገሩ — ሲያቆሙ በራስ-ሰር ይላካል",
  voiceTranscribing: "ድምጽዎን በመረዳት ላይ...",
  voiceThinking: "በማሰብ ላይ...",
  voiceSpeaking: "በመናገር ላይ...",
  voiceMutedLabel: "ድምጽ ተዘግቷል",
  voiceVolume: "የድምጽ መጠን",
  muteVoice: "ድምጽ ዝጋ",
  unmuteVoice: "ድምጽ ክፈት",
  tapToInterrupt: "ለማቋረጥና ለመናገር ይንኩ",
  voiceReadyHint: "እርስዎ እስኪያቆሙት ድረስ የድምጽ ውይይቱ ይቀጥላል",
  voiceResumeListening: "ለመናገር ይንኩ",
  maleVoice: "ወንድ",
  femaleVoice: "ሴት",
  talkWithDawit: "ከዳዊት AI ጋር በድምጽ ተወያይ",
  uploadImage: "ምስል ጫን",
  uploadFilePdf: "PDF ወይም ፋይል አያይዝ",
  profileSection: "የተጠቃሚ መገለጫ",
  profileSubtitle: "ስምዎ በ DAWIT AI ውስጥ እንዴት እንደሚታይ ያስተካክሉ።",
  displayName: "የሚታይ ስም",
  displayNamePlaceholder: "ስምዎን ያስገቡ",
  profileBio: "ሙያ ወይም ማስታወሻ",
  profileBioPlaceholder: "ምሳሌ፡ ተማሪ፣ ገንቢ፣ ዲዛይነር...",
  localWorkspace: "የግል መስሪያ ቦታ",
  chatHistory: "የውይይት ታሪክ",
  greetingTag: "ድምጽ እና ብዙ-ዘርፍ ብልህነት",
  voiceConnecting: "በመገናኘት ላይ...",
  voiceLiveHint: "በተፈጥሮ ይናገሩ — ዳዊት ቃልበቃል በቀጥታ ይመልሳል",
  youLabel: "እርስዎ",
  modeLabel: "የረዳት ሁኔታ",
  modeAssistant: "መደበኛ ረዳት",
  modeAssistantDesc: "ለዕለታዊ ውይይት፣ ትርጉም፣ ድምጽ እና ፋይል ትንተና።",
  modeEngineer: "Engineer Pro",
  modeEngineerShort: "Engineer",
  modeEngineerDesc:
    "ከፍተኛ የሶፍትዌር መሀንዲስ ሁኔታ፡ ጥልቅ ማሰብ፣ ሙሉ የፕሮጀክት መዋቅር፣ ዲባጊንግ እና የደህንነት ፍተሻ።",
  engineerWelcomeSubtitle:
    "Ultra Pro Software Engineer ሁኔታ በርቷል — ሙሉ አርክቴክቸር፣ የፕሮጀክት ፋይል መዋቅር፣ ጥልቅ ዲባጊንግ፣ የደህንነት ፍተሻ እና ፕሮግራሚንግ በአማርኛ ወይም በእንግሊዝኛ።",
  engineerPlaceholder:
    "የሚሰራ ሶፍትዌር ግለጽ፣ ስህተት (error) ለጥፍ ወይም ስለ ኮድ ጠይቅ...",
  engineerPrompts: [
    {
      title: "ሙሉ ሶፍትዌር አርክቴክቸር",
      subtitle: "የፋይል መዋቅር፣ ዳታቤዝ፣ API እና የአሰራር እቅድ",
      prompt:
        "ለአንድ አነስተኛ ሱቅ የዕቃ ዝርዝር (inventory) እና የሽያጭ አስተዳደር ሙሉ ድረ-ገጽ ስርዓት አርክቴክቸር፣ ምርጥ ቴክኖሎጂ፣ የዳታቤዝ ንድፍ፣ የፋይል መዋቅር እና የደህንነት እርምጃዎችን በዝርዝር ንደፍልኝ።",
    },
    {
      title: "ስህተት (Bug) ፈልግና አስተካክል",
      subtitle: "ዋናውን መንስኤ (root cause) በማግኘት አስተካክል",
      prompt:
        "በድረ-ገጼ ወይም በመተግበሪያዬ ውስጥ የኮድ ስህተት ገጥሞኛል። መንስኤውን በፍጥነት እንድናገኝ የትኞቹን የስህተት መልዕክቶች እና ፋይሎች ማጋራት እንዳለብኝ በግልጽ አሳየኝ።",
    },
    {
      title: "የደህንነት እና የኮድ ግምገማ",
      subtitle: "ተጋላጭነቶችን እና የአፈጻጸም ችግሮችን ፈትሽ",
      prompt:
        "አንድ Node.js እና React መተግበሪያ ወደ ፕሮዳክሽን ከመልቀቄ በፊት ማረጋገጥ ያለብኝን ዋና የደህንነት እና የኮድ ጥራት ዝርዝር አዘጋጅልኝ።",
    },
    {
      title: "ፕሮግራሚንግ በቀላል አማርኛ",
      subtitle: "API፣ ዳታቤዝ እና አርክቴክቸር በቀላሉ ተማር",
      prompt:
        "Backend API፣ Frontend እና Database እንዴት አብረው እንደሚሰሩ በቀላል አማርኛ ከግልጽ ምሳሌ ጋር አብራራልኝ።",
    },
  ],
};

export const translations: Record<UILanguage, Translations> = {
  en,
  am,
};
