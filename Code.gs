// ============================================================
// UP CAPES Automation Team — Gmail Add-On with Gemini AI
// ============================================================

const GEMINI_API_KEY = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=" + GEMINI_API_KEY;

function listAvailableModels() {
  const url = "https://generativelanguage.googleapis.com/v1beta/models?key=" + GEMINI_API_KEY;
  const response = UrlFetchApp.fetch(url);
  Logger.log(response.getContentText());
}

function testGeminiDirectly() {
  const thread = GmailApp.search("in:inbox")[0]; // grabs your first inbox thread
  const summary = extractThreadSummary(thread);
  const result = callGemini(summary);
  Logger.log("RESULT: " + result);
}

// ============================================================
// HOMEPAGE / TRIGGER: fires when an email/thread is opened
// ============================================================

function buildAddOn(e) {
  return buildCard(e);
}

function onGmailMessageOpen(e) {
  return buildCard(e);
}

// ============================================================
// MAIN CARD BUILDER
// ============================================================

function buildCard(e) {
  const accessToken = e.messageMetadata ? e.messageMetadata.accessToken : e.gmail.accessToken;
  const messageId   = e.messageMetadata ? e.messageMetadata.messageId  : e.gmail.messageId;

  GmailApp.setCurrentMessageAccessToken(accessToken);

  const thread        = GmailApp.getMessageById(messageId).getThread();
  const threadSummary = extractThreadSummary(thread);
  const suggestion    = callGemini(threadSummary);

  return renderCard(suggestion, e);
}

// ============================================================
// EXTRACT ALL EMAILS IN THE THREAD
// ============================================================

function extractThreadSummary(thread) {
  const messages = thread.getMessages();
  let summary = "";

  messages.forEach(function (msg, index) {
    const from    = msg.getFrom();
    const date    = msg.getDate().toDateString();
    const subject = msg.getSubject();
    const body    = msg.getPlainBody().substring(0, 1500); // cap per message to avoid token overload

    summary +=
      "--- Email " + (index + 1) + " ---\n" +
      "From: "    + from    + "\n" +
      "Date: "    + date    + "\n" +
      "Subject: " + subject + "\n" +
      "Body:\n"   + body    + "\n\n";
  });

  return summary;
}

// ============================================================
// CALL GEMINI API
// ============================================================

function callGemini(threadSummary) {
  const systemInstruction =
    "You are a professional and friendly email support assistant for UP CAPES (University of the Philippines" +
    "Career Assistance for Engineering Students), specifically for the IT Automation Team. " +
    "UP CAPES manages student services including the CAPES Card (a digital student ID), job fairs, mixer, CAPES Week, Upskill and other academic programs " +
    "exclusively for UP students and alumni.\n\n" +

    "YOUR TASK:\n" +
    "Read the full email thread provided and draft a clear, concise, and helpful reply to the LATEST email in the thread. " +
    "The reply should come from 'UP CAPES Automation Team'.\n\n" +

    "TONE & STYLE GUIDELINES:\n" +
    "- Be warm, friendly, yet professional — like a helpful campus office assistant.\n" +
    "- Address the sender by their first name if it can be identified from the thread.\n" +
    "- Keep the response concise and direct. Do not repeat information unnecessarily.\n" +
    "- Use simple, clear language. Avoid jargon.\n" +
    "- If a specific detail (like a link, document, or information) is missing and needs to be filled in, " +
    "  use a clear placeholder like <insert specific detail here> so the human reviewer knows to complete it.\n\n" +

    "COMMON SCENARIOS YOU HANDLE:\n" +
    "1. CAPES Card issues — username corrections, wrong email on registration, resending the digital ID, " +
    "   account lookup, and other card-related concerns.\n" +
    "2. Job Fair inquiries — eligibility (UP students and alumni only), registration questions, schedules.\n" +
    "3. General support — form issues, email errors, re-sending confirmations, QR codes, etc.\n\n" +

    "IMPORTANT RULES:\n" +
    "- Do NOT make up specific details like links, ID numbers, or personal data. Use placeholders instead.\n" +
    "- If the issue appears already resolved (e.g., the sender confirmed they received what they needed), " +
    "  acknowledge it warmly and close the thread politely.\n" +
    "- Always end with:\n" +
    "  Regards,\n" +
    "  UP CAPES Automation Team\n\n" +

    "Here is the full email thread:\n\n" + threadSummary;

  const payload = {
    contents: [
      {
        parts: [{ text: systemInstruction }]
      }
    ],
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 512
    }
  };

  const options = {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  try {
    const response = UrlFetchApp.fetch(GEMINI_API_URL, options);
    const raw      = response.getContentText();

    Logger.log("STATUS: " + response.getResponseCode());
    Logger.log("RAW RESPONSE: " + raw);

    const json = JSON.parse(raw);

    if (json.candidates && json.candidates.length > 0) {
      const candidate = json.candidates[0];

      // check if content was blocked
      if (candidate.finishReason === "SAFETY" || candidate.finishReason === "RECITATION") {
        return "⚠️ Gemini blocked the response due to safety filters. Try re-analyzing.";
      }

      // check if content parts exist
      if (candidate.content && candidate.content.parts && candidate.content.parts.length > 0) {
        return candidate.content.parts[0].text.trim();
      } else {
        Logger.log("No content parts found: " + JSON.stringify(candidate));
        return "⚠️ Gemini returned an empty reply. Try re-analyzing.";
      }

    } else if (json.promptFeedback) {
      Logger.log("Prompt feedback: " + JSON.stringify(json.promptFeedback));
      return "⚠️ Gemini flagged the prompt: " + json.promptFeedback.blockReason;

    } else {
      Logger.log("Unexpected response shape: " + raw);
      return "⚠️ Unexpected response from Gemini. Check the logs.";
    }

  } catch (err) {
    Logger.log("FETCH ERROR: " + err.message);
    return "⚠️ Error calling Gemini: " + err.message;
  }
}

// ============================================================
// RENDER THE CARD UI
// ============================================================

function renderCard(suggestion, e) {
  const card    = CardService.newCardBuilder();
  const section = CardService.newCardSection();

  // Header label
  section.addWidget(
    CardService.newTextParagraph().setText(
      "<b>✨ Suggested Reply</b>"
    )
  );

  // The AI-generated reply in a text input (editable)
  const replyBox = CardService.newTextInput()
    .setFieldName("suggested_reply")
    .setTitle("Edit before sending")
    .setMultiline(true)
    .setValue(suggestion);

  section.addWidget(replyBox);

  // Re-analyze button
  const reAnalyzeAction = CardService.newAction()
    .setFunctionName("onReAnalyze");

  const reAnalyzeButton = CardService.newTextButton()
    .setText("🔄 Re-analyze Thread")
    .setOnClickAction(reAnalyzeAction)
    .setTextButtonStyle(CardService.TextButtonStyle.OUTLINED);

  // Copy hint
  section.addWidget(
    CardService.newTextParagraph().setText(
      "<i>✏️ Review and edit the reply above, then copy it.</i>"
    )
  );

  section.addWidget(
    CardService.newButtonSet().addButton(reAnalyzeButton)
  );

  card.addSection(section);

  return card.build();
}

// ============================================================
// RE-ANALYZE BUTTON HANDLER
// ============================================================

function onReAnalyze(e) {
  return buildCard(e);
}
