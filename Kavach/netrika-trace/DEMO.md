# Kavach demo guide (about 5 minutes)

## Before you start
1. Run `.\start-demo.ps1` (builds the dashboard on first run, starts the server, opens the browser).
2. Log in with `admin@enterprise.com` / `Admin@123456`.
3. In Chrome open `chrome://extensions`, find **Kavach / Netrika DLP** and press the reload button, then refresh any open ChatGPT or Gemini tabs.
4. The dashboard's **Devices** page should show your browser as **Online**.

## The story
**1. The problem (30 s).** Employees paste company data into AI chatbots. Kavach sits between them and the AI and stops sensitive data before it leaves the browser.

**2. Block a leak with the extension (90 s).**
- Open ChatGPT. Open `test_documents/sensitive_test.txt`, copy a few lines, paste them into the chat and press send.
- Kavach blocks the message and shows a full-screen explanation of why.
- Try `test_documents/sensitive_small.docx` as a file upload: also blocked.
- Send `test_documents/clean_test.txt`: allowed.

**3. Show the evidence (90 s).**
- Dashboard → **Incidents**. The newest rows are the ones you just made.
- Click a blocked row. Show **Why this was blocked**, the risk meter, and **Where the sensitive data was**: each finding with its line and the surrounding text, values masked. Only masked previews are stored.
- Press **Download PDF** to show the report.

**4. Tune it (60 s).** **Detection** → Rules (thresholds and toggles) and Scanner (policy profile: Strict, Balanced, Relaxed).

**5. Prove it works (60 s).** **Detection → Model quality → Run evaluation** scores the live detectors on a labelled benchmark and shows precision, recall and the confusion matrix. It takes about 30 seconds.

**6. Chat sandbox (optional).** **AI Chat sandbox**: type a message containing `ABCDE1234F` (a PAN) to see it stopped on the device before it is sent.

## If something goes wrong
- *Dashboard shows old data or a blank page:* hard refresh with Ctrl+Shift+R.
- *Extension says "Kavach was updated":* refresh the chat tab.
- *Port 8888 busy:* close the old server window, then run the script again.
- *Background traffic:* the incident log hides the AI sites' own analytics calls. Tick **Background traffic** to see them.
