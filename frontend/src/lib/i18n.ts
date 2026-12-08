// Strings for the public pages. Have a native speaker check every Sinhala and Tamil line before the demo.

export type UiLang = "si" | "ta" | "en"

const en = {
  langName: "English",
  pageTitle: "Request help",
  pageIntro: "Tell us where you are and what's happening. A coordinator will call you back.",
  emergency: "If someone's life is in danger right now, call 117.",

  whereTitle: "Where is help needed?",
  useLocation: "Use my current location",
  locating: "Finding your location…",
  locationSet: "Location added",
  locationFailed: "Couldn't get your location. Type the address or nearest landmark instead.",
  remove: "Remove",
  address: "Address or nearest landmark",
  addressHint: "For example: behind Kelaniya temple, Peliyagoda road",
  district: "District",
  chooseDistrict: "Choose a district",

  whatTitle: "What's happening?",
  waterLevel: "How deep is the water?",
  water: { ankle: "Ankle", knee: "Knee", waist: "Waist", chest: "Chest", roof: "On the roof" },
  people: "How many people need help?",
  vulnerableTitle: "Is anyone here…",
  vulnerable: { elderly: "Elderly", child: "Children", infant: "Babies", pregnant: "Pregnant", disabled: "Can't walk or disabled" },
  needsTitle: "What do you need?",
  needs: { rescue: "Rescue or boat", medicine: "Medicine", food: "Food", water: "Drinking water", shelter: "Shelter" },
  describe: "Describe the situation",
  describeHint: "Anything else the rescue team should know: injuries, medicines needed, how to reach you.",
  voice: "Record a voice note",
  stopVoice: "Stop recording",
  voiceReady: "Voice note added",
  photos: "Add photos",
  micFailed: "The microphone isn't available. Type your message instead.",

  contactTitle: "Your contact details",
  name: "Your name",
  phone: "Phone number",
  phoneHint: "We'll call this number to confirm and send help.",
  forOther: "I'm asking for help for someone else",
  otherName: "Their name",
  otherPhone: "Their phone number (if they can answer)",
  consent: "Share my details with rescue teams so they can contact me.",

  submit: "Send request",
  sending: "Sending…",
  required: "Required",

  errName: "Enter your name.",
  errPhone: "Enter a phone number we can call, for example 077 123 4567.",
  errWhere: "Tell us where help is needed: share your location, choose a district, or type an address.",
  errWhat: "Tell us what's happening: choose the water level or what you need, describe it, or record a voice note.",
  errConsent: "Tick the box so rescue teams can contact you.",

  doneTitle: "We've received your request",
  refLabel: "Your reference number",
  refHint: "Keep this number. Use it to check your request.",
  next1: "Our team reads your request.",
  next2: "A coordinator calls {phone} to confirm.",
  next3: "A rescue or relief team is sent.",
  understood: "What we understood",
  reading: "We're reading your request. You can leave this page.",
  track: "Check my request",
  another: "Send another request",
}

type Strings = typeof en

const si: Strings = {
  langName: "සිංහල",
  pageTitle: "උදව් ඉල්ලන්න",
  pageIntro: "ඔබ සිටින තැන සහ සිදුවන දේ අපට කියන්න. සම්බන්ධීකාරකයෙක් ඔබට නැවත ඇමතුමක් ලබා දෙනු ඇත.",
  emergency: "කෙනෙකුගේ ජීවිතය දැන්ම අනතුරේ නම්, 117 අමතන්න.",

  whereTitle: "උදව් අවශ්‍ය කොහේද?",
  useLocation: "මගේ වර්තමාන ස්ථානය භාවිතා කරන්න",
  locating: "ඔබේ ස්ථානය සොයමින්…",
  locationSet: "ස්ථානය එක් කළා",
  locationFailed: "ඔබේ ස්ථානය ලබා ගත නොහැකි විය. ලිපිනය හෝ ළඟම ස්ථානය ටයිප් කරන්න.",
  remove: "ඉවත් කරන්න",
  address: "ලිපිනය හෝ ළඟම සලකුණ",
  addressHint: "උදාහරණයක්: කැලණිය පන්සල පිටුපස, පෑලියගොඩ පාර",
  district: "දිස්ත්‍රික්කය",
  chooseDistrict: "දිස්ත්‍රික්කයක් තෝරන්න",

  whatTitle: "සිදුවන්නේ කුමක්ද?",
  waterLevel: "වතුර කොපමණ ගැඹුරුද?",
  water: { ankle: "වළලුකර", knee: "දණහිස", waist: "ඉණ", chest: "පපුව", roof: "වහලය මත" },
  people: "උදව් අවශ්‍ය කී දෙනෙක්ද?",
  vulnerableTitle: "මෙහි සිටිනවාද…",
  vulnerable: { elderly: "වැඩිහිටියන්", child: "ළමයින්", infant: "බිළිඳුන්", pregnant: "ගර්භණී", disabled: "ඇවිදීමට නොහැකි / ආබාධිත" },
  needsTitle: "ඔබට අවශ්‍ය කුමක්ද?",
  needs: { rescue: "බේරා ගැනීම හෝ බෝට්ටුවක්", medicine: "බෙහෙත්", food: "ආහාර", water: "පානීය ජලය", shelter: "නවාතැන්" },
  describe: "තත්ත්වය විස්තර කරන්න",
  describeHint: "බේරුම් කණ්ඩායම දැනගත යුතු වෙනත් දේ: තුවාල, අවශ්‍ය බෙහෙත්, ඔබ වෙත ළඟා වන ආකාරය.",
  voice: "හඬ පණිවිඩයක් පටිගත කරන්න",
  stopVoice: "පටිගත කිරීම නවත්වන්න",
  voiceReady: "හඬ පණිවිඩය එක් කළා",
  photos: "ඡායාරූප එක් කරන්න",
  micFailed: "මයික්‍රෆෝනය ලබා ගත නොහැක. ඔබේ පණිවිඩය ටයිප් කරන්න.",

  contactTitle: "ඔබේ සම්බන්ධතා විස්තර",
  name: "ඔබේ නම",
  phone: "දුරකථන අංකය",
  phoneHint: "තහවුරු කිරීමට සහ උදව් එවීමට අපි මෙම අංකයට අමතන්නෙමු.",
  forOther: "මම වෙනත් කෙනෙකු වෙනුවෙන් උදව් ඉල්ලනවා",
  otherName: "ඔවුන්ගේ නම",
  otherPhone: "ඔවුන්ගේ දුරකථන අංකය (පිළිතුරු දිය හැකි නම්)",
  consent: "මා හා සම්බන්ධ වීමට බේරුම් කණ්ඩායම් සමඟ මගේ විස්තර බෙදා ගන්න.",

  submit: "ඉල්ලීම යවන්න",
  sending: "යවමින්…",
  required: "අනිවාර්යයි",

  errName: "ඔබේ නම ඇතුළත් කරන්න.",
  errPhone: "අපට ඇමතිය හැකි දුරකථන අංකයක් ඇතුළත් කරන්න, උදා: 077 123 4567.",
  errWhere: "උදව් අවශ්‍ය තැන කියන්න: ස්ථානය බෙදා ගන්න, දිස්ත්‍රික්කයක් තෝරන්න, නැත්නම් ලිපිනය ටයිප් කරන්න.",
  errWhat: "සිදුවන දේ කියන්න: වතුර මට්ටම හෝ අවශ්‍ය දේ තෝරන්න, විස්තර කරන්න, නැත්නම් හඬ පණිවිඩයක් යවන්න.",
  errConsent: "බේරුම් කණ්ඩායම්වලට ඔබ හා සම්බන්ධ වීමට කොටුව සලකුණු කරන්න.",

  doneTitle: "ඔබේ ඉල්ලීම අපට ලැබුණා",
  refLabel: "ඔබේ යොමු අංකය",
  refHint: "මෙම අංකය තබා ගන්න. ඔබේ ඉල්ලීම පරීක්ෂා කිරීමට එය භාවිතා කරන්න.",
  next1: "අපේ කණ්ඩායම ඔබේ ඉල්ලීම කියවයි.",
  next2: "සම්බන්ධීකාරකයෙක් තහවුරු කිරීමට {phone} අමතයි.",
  next3: "බේරුම් හෝ සහන කණ්ඩායමක් එවනු ලැබේ.",
  understood: "අපට තේරුණු දේ",
  reading: "අපි ඔබේ ඉල්ලීම කියවමින් සිටිමු. ඔබට මෙම පිටුවෙන් ඉවත් විය හැක.",
  track: "මගේ ඉල්ලීම පරීක්ෂා කරන්න",
  another: "තවත් ඉල්ලීමක් යවන්න",
}

const ta: Strings = {
  langName: "தமிழ்",
  pageTitle: "உதவி கோருங்கள்",
  pageIntro: "நீங்கள் எங்கே இருக்கிறீர்கள், என்ன நடக்கிறது என்று சொல்லுங்கள். ஒருங்கிணைப்பாளர் உங்களை மீண்டும் அழைப்பார்.",
  emergency: "யாருடைய உயிராவது இப்போது ஆபத்தில் இருந்தால், 117 ஐ அழையுங்கள்.",

  whereTitle: "உதவி எங்கே தேவை?",
  useLocation: "எனது தற்போதைய இருப்பிடத்தைப் பயன்படுத்து",
  locating: "உங்கள் இருப்பிடத்தைத் தேடுகிறது…",
  locationSet: "இருப்பிடம் சேர்க்கப்பட்டது",
  locationFailed: "உங்கள் இருப்பிடத்தைப் பெற முடியவில்லை. முகவரி அல்லது அருகிலுள்ள அடையாளத்தைத் தட்டச்சு செய்யுங்கள்.",
  remove: "நீக்கு",
  address: "முகவரி அல்லது அருகிலுள்ள அடையாளம்",
  addressHint: "உதாரணம்: களனி விகாரைக்குப் பின்னால், பேலியகொடை வீதி",
  district: "மாவட்டம்",
  chooseDistrict: "மாவட்டத்தைத் தேர்ந்தெடுங்கள்",

  whatTitle: "என்ன நடக்கிறது?",
  waterLevel: "தண்ணீர் எவ்வளவு ஆழம்?",
  water: { ankle: "கணுக்கால்", knee: "முழங்கால்", waist: "இடுப்பு", chest: "மார்பு", roof: "கூரை மேல்" },
  people: "எத்தனை பேருக்கு உதவி தேவை?",
  vulnerableTitle: "இங்கே இருக்கிறார்களா…",
  vulnerable: { elderly: "முதியோர்", child: "குழந்தைகள்", infant: "கைக்குழந்தைகள்", pregnant: "கர்ப்பிணி", disabled: "நடக்க முடியாதவர் / மாற்றுத்திறனாளி" },
  needsTitle: "உங்களுக்கு என்ன தேவை?",
  needs: { rescue: "மீட்பு அல்லது படகு", medicine: "மருந்து", food: "உணவு", water: "குடிநீர்", shelter: "தங்குமிடம்" },
  describe: "நிலைமையை விவரியுங்கள்",
  describeHint: "மீட்புக் குழு அறிய வேண்டிய வேறு எதுவும்: காயங்கள், தேவையான மருந்துகள், உங்களை அடையும் வழி.",
  voice: "குரல் செய்தியைப் பதிவு செய்",
  stopVoice: "பதிவை நிறுத்து",
  voiceReady: "குரல் செய்தி சேர்க்கப்பட்டது",
  photos: "புகைப்படங்களைச் சேர்",
  micFailed: "ஒலிவாங்கி கிடைக்கவில்லை. உங்கள் செய்தியைத் தட்டச்சு செய்யுங்கள்.",

  contactTitle: "உங்கள் தொடர்பு விவரங்கள்",
  name: "உங்கள் பெயர்",
  phone: "தொலைபேசி எண்",
  phoneHint: "உறுதிப்படுத்தவும் உதவி அனுப்பவும் இந்த எண்ணை அழைப்போம்.",
  forOther: "நான் வேறொருவருக்காக உதவி கோருகிறேன்",
  otherName: "அவர்களின் பெயர்",
  otherPhone: "அவர்களின் தொலைபேசி எண் (பதிலளிக்க முடிந்தால்)",
  consent: "என்னைத் தொடர்புகொள்ள மீட்புக் குழுக்களுடன் என் விவரங்களைப் பகிருங்கள்.",

  submit: "கோரிக்கையை அனுப்பு",
  sending: "அனுப்புகிறது…",
  required: "கட்டாயம்",

  errName: "உங்கள் பெயரை உள்ளிடுங்கள்.",
  errPhone: "நாங்கள் அழைக்கக்கூடிய தொலைபேசி எண்ணை உள்ளிடுங்கள், உதாரணம் 077 123 4567.",
  errWhere: "உதவி எங்கே தேவை என்று சொல்லுங்கள்: இருப்பிடத்தைப் பகிருங்கள், மாவட்டத்தைத் தேர்ந்தெடுங்கள் அல்லது முகவரியைத் தட்டச்சு செய்யுங்கள்.",
  errWhat: "என்ன நடக்கிறது என்று சொல்லுங்கள்: தண்ணீர் மட்டம் அல்லது தேவையைத் தேர்ந்தெடுங்கள், விவரியுங்கள் அல்லது குரல் செய்தியைப் பதிவு செய்யுங்கள்.",
  errConsent: "மீட்புக் குழுக்கள் உங்களைத் தொடர்புகொள்ள பெட்டியைத் தேர்வு செய்யுங்கள்.",

  doneTitle: "உங்கள் கோரிக்கை கிடைத்தது",
  refLabel: "உங்கள் குறிப்பு எண்",
  refHint: "இந்த எண்ணை வைத்திருங்கள். உங்கள் கோரிக்கையைச் சரிபார்க்க இதைப் பயன்படுத்துங்கள்.",
  next1: "எங்கள் குழு உங்கள் கோரிக்கையைப் படிக்கிறது.",
  next2: "உறுதிப்படுத்த ஒருங்கிணைப்பாளர் {phone} ஐ அழைப்பார்.",
  next3: "மீட்பு அல்லது நிவாரணக் குழு அனுப்பப்படும்.",
  understood: "நாங்கள் புரிந்துகொண்டது",
  reading: "உங்கள் கோரிக்கையைப் படிக்கிறோம். நீங்கள் இந்தப் பக்கத்தை விட்டு வெளியேறலாம்.",
  track: "என் கோரிக்கையைச் சரிபார்",
  another: "இன்னொரு கோரிக்கையை அனுப்பு",
}

export const STRINGS: Record<UiLang, Strings> = { en, si, ta }

export const DISTRICTS = [
  "Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle", "Gampaha", "Hambantota",
  "Jaffna", "Kalutara", "Kandy", "Kegalle", "Kilinochchi", "Kurunegala", "Mannar", "Matale", "Matara",
  "Monaragala", "Mullaitivu", "Nuwara Eliya", "Polonnaruwa", "Puttalam", "Ratnapura", "Trincomalee", "Vavuniya",
]

/** Same rule as the backend: 0771234567, +94771234567, or +<country> numbers from abroad. */
export function looksLikePhone(raw: string): boolean {
  const s = raw.trim()
  const digits = s.replace(/\D/g, "")
  if (s.startsWith("+")) return digits.length >= 8 && digits.length <= 15
  if (digits.startsWith("94")) return digits.length === 11
  if (digits.startsWith("0")) return digits.length === 10
  return digits.length === 9
}

// ---------- Landing page and public navbar ----------

const landingEn = {
  navRivers: "River levels",
  navTrack: "Check a request",
  navHow: "How it works",
  coordinator: "Coordinator sign in",
  heroTitle: "Caught in a flood? Ask for help here.",
  heroIntro:
    "Tell us where you are and what's happening, in Sinhala, Tamil or English. A coordinator calls you back and sends a rescue or relief team.",
  heroNote: "Takes about 2 minutes. You can send a voice note instead of typing.",
  danger: "Life in danger right now?",
  dangerCall: "Call the Disaster Management Centre on 117.",
  emergencyTitle: "Emergency numbers",
  riversTitle: "Rivers right now",
  riversAll: "See all stations",
  latest: "Latest reading",
  howTitle: "What happens after you ask",
  how: [
    ["You tell us where and what", "Share your location, how deep the water is, who is with you and what you need. You get a reference number straight away."],
    ["A coordinator calls you", "The most urgent requests are read first. Someone calls the number you gave to confirm the details."],
    ["A team is sent", "The nearest rescue, medical or relief team is sent to you. Check progress any time with your reference number."],
  ] as [string, string][],
  checkTitle: "Already sent a request?",
  checkIntro: "Enter your reference number to see if a team is on the way.",
  check: "Check",
  footerData: "River data: Irrigation Department, Hydrology and Disaster Management Division",
  footerWarn: "Always follow official warnings from the Disaster Management Centre",
  floodNow: "{n} river gauges at flood level now",
}

type LandingStrings = typeof landingEn

const landingSi: LandingStrings = {
  navRivers: "ගංගා මට්ටම්",
  navTrack: "ඉල්ලීමක් පරීක්ෂා කරන්න",
  navHow: "එය ක්‍රියා කරන්නේ කෙසේද",
  coordinator: "සම්බන්ධීකාරක පිවිසුම",
  heroTitle: "ගංවතුරට හසු වුණාද? මෙතැනින් උදව් ඉල්ලන්න.",
  heroIntro:
    "ඔබ සිටින තැන සහ සිදුවන දේ සිංහලෙන්, දෙමළෙන් හෝ ඉංග්‍රීසියෙන් අපට කියන්න. සම්බන්ධීකාරකයෙක් ඔබට නැවත අමතා බේරුම් හෝ සහන කණ්ඩායමක් එවයි.",
  heroNote: "විනාඩි 2ක් පමණ ගතවේ. ටයිප් කිරීම වෙනුවට හඬ පණිවිඩයක් යැවිය හැක.",
  danger: "දැන්ම ජීවිත අනතුරක්ද?",
  dangerCall: "ආපදා කළමනාකරණ මධ්‍යස්ථානයට 117 අමතන්න.",
  emergencyTitle: "හදිසි ඇමතුම් අංක",
  riversTitle: "ගංගා දැන්",
  riversAll: "සියලු මධ්‍යස්ථාන බලන්න",
  latest: "අවසන් කියවීම",
  howTitle: "ඔබ ඉල්ලූ පසු සිදුවන දේ",
  how: [
    ["ඔබ කොහේද, කුමක්ද යන්න කියනවා", "ඔබේ ස්ථානය, වතුර ගැඹුර, ඔබ සමඟ සිටින අය සහ අවශ්‍ය දේ කියන්න. ඔබට වහාම යොමු අංකයක් ලැබේ."],
    ["සම්බන්ධීකාරකයෙක් ඔබට අමතයි", "වඩාත්ම හදිසි ඉල්ලීම් මුලින්ම කියවනු ලැබේ. විස්තර තහවුරු කිරීමට ඔබ දුන් අංකයට අමතයි."],
    ["කණ්ඩායමක් එවනු ලැබේ", "ළඟම බේරුම්, වෛද්‍ය හෝ සහන කණ්ඩායම ඔබ වෙත එවයි. ඔබේ යොමු අංකයෙන් ඕනෑම වේලාවක ප්‍රගතිය බලන්න."],
  ],
  checkTitle: "දැනටමත් ඉල්ලීමක් යැව්වාද?",
  checkIntro: "කණ්ඩායමක් එනවාදැයි බැලීමට ඔබේ යොමු අංකය ඇතුළත් කරන්න.",
  check: "පරීක්ෂා කරන්න",
  footerData: "ගංගා දත්ත: වාරිමාර්ග දෙපාර්තමේන්තුව, ජල විද්‍යා සහ ආපදා කළමනාකරණ අංශය",
  footerWarn: "ආපදා කළමනාකරණ මධ්‍යස්ථානයේ නිල අනතුරු ඇඟවීම් සැමවිටම අනුගමනය කරන්න",
  floodNow: "ජල මට්ටම් මාපක {n}ක් දැන් ගංවතුර මට්ටමේ",
}

const landingTa: LandingStrings = {
  navRivers: "ஆற்று நீர்மட்டம்",
  navTrack: "கோரிக்கையைச் சரிபார்",
  navHow: "இது எப்படி வேலை செய்கிறது",
  coordinator: "ஒருங்கிணைப்பாளர் உள்நுழைவு",
  heroTitle: "வெள்ளத்தில் சிக்கியுள்ளீர்களா? இங்கே உதவி கோருங்கள்.",
  heroIntro:
    "நீங்கள் எங்கே இருக்கிறீர்கள், என்ன நடக்கிறது என்று சிங்களம், தமிழ் அல்லது ஆங்கிலத்தில் சொல்லுங்கள். ஒருங்கிணைப்பாளர் உங்களை அழைத்து மீட்பு அல்லது நிவாரணக் குழுவை அனுப்புவார்.",
  heroNote: "சுமார் 2 நிமிடங்கள் ஆகும். தட்டச்சு செய்வதற்குப் பதிலாக குரல் செய்தி அனுப்பலாம்.",
  danger: "இப்போது உயிருக்கு ஆபத்தா?",
  dangerCall: "அனர்த்த முகாமைத்துவ நிலையத்தை 117 இல் அழையுங்கள்.",
  emergencyTitle: "அவசர எண்கள்",
  riversTitle: "இப்போதைய ஆற்று நிலை",
  riversAll: "அனைத்து நிலையங்களையும் பார்",
  latest: "சமீபத்திய அளவீடு",
  howTitle: "நீங்கள் கோரிய பின் என்ன நடக்கும்",
  how: [
    ["எங்கே, என்ன என்று சொல்கிறீர்கள்", "உங்கள் இருப்பிடம், நீரின் ஆழம், உங்களுடன் இருப்பவர்கள், தேவைகளைப் பகிருங்கள். உடனே குறிப்பு எண் கிடைக்கும்."],
    ["ஒருங்கிணைப்பாளர் அழைப்பார்", "மிக அவசரமான கோரிக்கைகள் முதலில் படிக்கப்படும். விவரங்களை உறுதிப்படுத்த நீங்கள் தந்த எண்ணை அழைப்பார்கள்."],
    ["குழு அனுப்பப்படும்", "அருகிலுள்ள மீட்பு, மருத்துவ அல்லது நிவாரணக் குழு அனுப்பப்படும். உங்கள் குறிப்பு எண்ணால் எப்போதும் நிலையைப் பார்க்கலாம்."],
  ],
  checkTitle: "ஏற்கனவே கோரிக்கை அனுப்பினீர்களா?",
  checkIntro: "குழு வருகிறதா என்று பார்க்க உங்கள் குறிப்பு எண்ணை உள்ளிடுங்கள்.",
  check: "சரிபார்",
  footerData: "ஆற்றுத் தரவு: நீர்ப்பாசனத் திணைக்களம், நீரியல் மற்றும் அனர்த்த முகாமைத்துவப் பிரிவு",
  footerWarn: "அனர்த்த முகாமைத்துவ நிலையத்தின் உத்தியோகபூர்வ எச்சரிக்கைகளை எப்போதும் பின்பற்றுங்கள்",
  floodNow: "{n} ஆற்று நீர்மட்ட அளவீடுகள் இப்போது வெள்ள மட்டத்தில்",
}

export const LANDING: Record<UiLang, LandingStrings> = { en: landingEn, si: landingSi, ta: landingTa }
