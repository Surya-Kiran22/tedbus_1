// Server-side notification templates. {placeholders} are replaced from `params`.
const templates = {
  en: {
    booking_confirmed: { title: "Booking confirmed", message: "Your seats {seats} on {route} for {date} are confirmed. Total fare: ₹{fare}." },
    booking_cancelled: { title: "Booking cancelled", message: "Your booking on {route} for {date} has been cancelled." },
    schedule_change: { title: "Schedule change", message: "Your bus on {route} on {date} now departs at {time}. We apologise for the inconvenience." },
    journey_reminder: { title: "Journey reminder", message: "Your journey on {route} is on {date} at {time}. Have a safe trip!" },
    promotion: { title: "{title}", message: "{message}" },
    test: { title: "Test notification", message: "This is a test notification from TedBus. Delivery tracking is working." },
  },
  hi: {
    booking_confirmed: { title: "बुकिंग की पुष्टि हुई", message: "{route} के लिए {date} की आपकी सीटें {seats} पक्की हो गई हैं। कुल किराया: ₹{fare}।" },
    booking_cancelled: { title: "बुकिंग रद्द हुई", message: "{date} को {route} की आपकी बुकिंग रद्द कर दी गई है।" },
    schedule_change: { title: "समय में बदलाव", message: "{date} को {route} की आपकी बस अब {time} बजे रवाना होगी। असुविधा के लिए खेद है।" },
    journey_reminder: { title: "यात्रा की याद दिलाना", message: "{route} की आपकी यात्रा {date} को {time} बजे है। आपकी यात्रा सुखद हो!" },
    promotion: { title: "{title}", message: "{message}" },
    test: { title: "परीक्षण सूचना", message: "यह TedBus की एक परीक्षण सूचना है। डिलीवरी ट्रैकिंग काम कर रही है।" },
  },
  te: {
    booking_confirmed: { title: "బుకింగ్ నిర్ధారించబడింది", message: "{date} తేదీన {route} కోసం మీ సీట్లు {seats} నిర్ధారించబడ్డాయి. మొత్తం ఛార్జీ: ₹{fare}." },
    booking_cancelled: { title: "బుకింగ్ రద్దు చేయబడింది", message: "{date} తేదీన {route} కోసం మీ బుకింగ్ రద్దు చేయబడింది." },
    schedule_change: { title: "షెడ్యూల్ మార్పు", message: "{date} తేదీన {route} బస్సు ఇప్పుడు {time} కి బయలుదేరుతుంది. అసౌకర్యానికి చింతిస్తున్నాము." },
    journey_reminder: { title: "ప్రయాణ రిమైండర్", message: "{route} ప్రయాణం {date} న {time} కి ఉంది. మీ ప్రయాణం సురక్షితంగా సాగాలి!" },
    promotion: { title: "{title}", message: "{message}" },
    test: { title: "పరీక్ష నోటిఫికేషన్", message: "ఇది TedBus నుండి పరీక్ష నోటిఫికేషన్. డెలివరీ ట్రాకింగ్ పని చేస్తోంది." },
  },
  ta: {
    booking_confirmed: { title: "முன்பதிவு உறுதியானது", message: "{date} அன்று {route} பயணத்திற்கான உங்கள் இருக்கைகள் {seats} உறுதி செய்யப்பட்டன. மொத்தக் கட்டணம்: ₹{fare}." },
    booking_cancelled: { title: "முன்பதிவு ரத்து செய்யப்பட்டது", message: "{date} அன்று {route} பயணத்திற்கான உங்கள் முன்பதிவு ரத்து செய்யப்பட்டது." },
    schedule_change: { title: "அட்டவணை மாற்றம்", message: "{date} அன்று {route} பேருந்து இப்போது {time} மணிக்குப் புறப்படும். சிரமத்திற்கு வருந்துகிறோம்." },
    journey_reminder: { title: "பயண நினைவூட்டல்", message: "உங்கள் {route} பயணம் {date} அன்று {time} மணிக்கு. பாதுகாப்பான பயணம் அமைய வாழ்த்துகள்!" },
    promotion: { title: "{title}", message: "{message}" },
    test: { title: "சோதனை அறிவிப்பு", message: "இது TedBus இன் சோதனை அறிவிப்பு. டெலிவரி கண்காணிப்பு செயல்படுகிறது." },
  },
};

function fill(str, params = {}) {
  return str.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined && params[k] !== null ? String(params[k]) : ""));
}

// Falls back to English when the language or the type is missing.
function render(type, language, params) {
  const lang = templates[language] && templates[language][type] ? language : "en";
  const tpl = templates[lang][type] || templates.en[type];
  return { language: lang, title: fill(tpl.title, params), message: fill(tpl.message, params) };
}

module.exports = { render, fill, templates };
