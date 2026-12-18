# Live Conversation

A conversation coach for face-to-face conversations. Type your goal in English, pick their speaking language, and start or stop the microphone yourself. The app translates what they said, then suggests a reply in their language written in English letters, with the English meaning below. It never speaks or commits to anything for you.

## Run on your Mac

Use Node.js 22 or newer (24 recommended).

    npm ci
    npm start

Open http://localhost:3000. **Ticket demo** gives you three scripted Kannada turns with no account, API key or microphone. The demo is fixed to the ticket scenario; changing the goal does not change its scripted replies.

## Try live speech

1. Copy .env.example to .env.
2. Set AZURE_SPEECH_REGION and AZURE_SPEECH_KEY from an Azure Speech resource. Set OPENAI_API_KEY from your OpenAI API project. Keep the file local and don't paste keys in chat or commit it. OPENAI_MODEL can be changed to a Chat Completions model that supports strict structured output.
3. Restart the server and select **Live conversation**. Choose Kannada for the first field test and set the goal to “Buy three cinema tickets. Check the total price before agreeing.”
4. Ask the other person before turning on the mic. Start listening; speak clearly and pause between turns. Stop listening when speaking privately or if your own speech is picked up. The app does not distinguish speakers. To test suggestions without Azure, use the paste field with only OpenAI configured.
5. Check numbers, price and suggested wording against the speaker, and measure time from the end of the sentence to the suggestion. Try mixed Kannada/English in a noisy place before relying on the app. Extra language choices are configurable, but were not validated with real audio.

Azure receives microphone audio; OpenAI receives the recognised text, your goal, and a short recent conversation context. The app does not persist audio, goals or transcripts. Provider data handling is separate. The local backend uses a loopback bind and checks the Host and Origin. Do not expose it publicly as-is: a phone test away from localhost needs a trusted HTTPS deployment with authentication, rate and spending limits before exposing provider-backed routes. The first version has no database, no text-to-speech, and no agent SDK.

## Design

Plain JavaScript frontend and a small Node.js server. Azure Speech streams provisional words to the screen and emits final turns; only final turns go to the reply endpoint. That endpoint asks the model for three fields: English translation, suggested reply in Roman letters, and English meaning. The browser retains up to six recent turns as model context, and changing modes or speaking language clears it. Stop the mic if speaker separation is important.

    npm test

Tests exercise sample turns, validation, cross-origin requests, and provider request/response contracts using mocks. They do not demonstrate live Kannada accuracy or latency.

## First commit

If your GitHub repository is still empty, extract these files in a fresh folder, then run:

    git init -b main
    git add .
    git commit -m "Build live conversation MVP"
    git remote add origin git@github.com:pradipchjana/live-conversation.git
    git push -u origin main

If you already have a local checkout, copy the source into it instead of initialising another repository and review the diff before committing.
