const express = require("express");
const Groq = require("groq-sdk");

const router = express.Router();

// Single AI model used across all endpoints
const MODEL = "llama-3.3-70b-versatile";

// Create a Groq client using the API key from backend/.env
function getGroqClient() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || apiKey === "your_key_here") {
    throw new Error(
      "GROQ_API_KEY is missing. Copy backend/.env.example to backend/.env and add your Groq API key."
    );
  }
  return new Groq({ apiKey });
}

// Helper: send a prompt to Groq and return plain text response
async function ask(prompt) {
  const groq = getGroqClient();
  const completion = await groq.chat.completions.create({
    model: MODEL,
    messages: [{ role: "user", content: prompt }],
    max_tokens: 1200,
    temperature: 0.4,
  });

  const text = completion?.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error("Groq returned an empty response.");
  }
  return text.trim();
}

// Helper: call ask() and safely extract & parse a JSON object from the reply
async function askJSON(prompt) {
  const raw = await ask(prompt);

  // Remove markdown code fences like ```json ... ```
  const cleaned = raw
    .replace(/```json\s*/gi, "")
    .replace(/```/g, "")
    .trim();

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1 || lastBrace < firstBrace) {
    throw new Error("AI response did not contain valid JSON.");
  }

  const jsonSlice = cleaned.slice(firstBrace, lastBrace + 1);
  try {
    return JSON.parse(jsonSlice);
  } catch (err) {
    throw new Error("Failed to parse JSON from AI response: " + err.message);
  }
}

// Helper: strip HTML tags from contentEditable note HTML and limit length
function stripHtml(html, maxLen = 120) {
  if (!html || typeof html !== "string") return "";
  const plain = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= maxLen) return plain;
  return plain.slice(0, maxLen).trim() + "...";
}

// Helper: turn folders > subjects > notes tree into compact plain text for prompts
function notesText(folders) {
  if (!Array.isArray(folders) || folders.length === 0) {
    return "No study notes added yet.";
  }

  const lines = [];
  for (const folder of folders) {
    const folderName = folder?.name || "Folder";
    const subjects = Array.isArray(folder?.subjects) ? folder.subjects : [];
    for (const subject of subjects) {
      const subjectName = subject?.name || "Subject";
      const notes = Array.isArray(subject?.notes) ? subject.notes : [];
      if (notes.length === 0) {
        lines.push(`[${folderName} > ${subjectName}] (no notes yet)`);
        continue;
      }
      for (const note of notes) {
        const title = note?.title || "Untitled";
        const snippet = stripHtml(note?.content || "", 120);
        lines.push(`[${folderName} > ${subjectName}] ${title}: ${snippet}`);
      }
    }
  }

  if (lines.length === 0) {
    return "No study notes added yet.";
  }

  // Keep prompt compact so Groq stays fast
  return lines.slice(0, 45).join("\n");
}

// Helper: extract a clean list of subjects from folders
function extractSubjects(folders) {
  const list = [];
  if (!Array.isArray(folders)) return list;
  for (const folder of folders) {
    const folderName = folder?.name || "General";
    const subjects = Array.isArray(folder?.subjects) ? folder.subjects : [];
    for (const subject of subjects) {
      list.push({
        name: subject?.name || "Untitled Subject",
        folder: folderName,
        noteCount: Array.isArray(subject?.notes) ? subject.notes.length : 0,
      });
    }
  }
  return list;
}

// ------------------------------------------------------------
// 1. POST /api/ai/chat
// ------------------------------------------------------------
router.post("/chat", async (req, res) => {
  try {
    const { messages, folders } = req.body || {};

    if (!Array.isArray(messages) || messages.length === 0) {
      throw new Error("Messages array cannot be empty.");
    }

    const notesSummary = notesText(folders);
    const historyText = messages
      .slice(-12)
      .map((m) => `${m.role === "assistant" ? "Study Buddy" : "Student"}: ${m.content || ""}`)
      .join("\n");

    const prompt = `You are Study Buddy, a helpful and encouraging AI tutor for a student.
Use the student's notes below when relevant, and explain concepts clearly using short paragraphs, **bold** key terms, and bullet points (- item).

STUDENT NOTES:
${notesSummary}

CONVERSATION:
${historyText}

Reply directly to the student's latest message:`;

    const reply = await ask(prompt);
    res.json({ reply });
  } catch (err) {
    res.status(500).json({ error: err.message || "Chat failed." });
  }
});

// ------------------------------------------------------------
// 2. POST /api/ai/exam-strategy
// ------------------------------------------------------------
router.post("/exam-strategy", async (req, res) => {
  try {
    const {
      folders = [],
      examName = "Upcoming Exam",
      examDate = "",
      hoursPerDay = 3,
      difficulty = "Medium",
      syllabusText = "",
    } = req.body || {};

    // Calculate days left from examDate (default 14 days if blank or invalid)
    let daysLeft = 14;
    if (examDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const target = new Date(examDate);
      target.setHours(0, 0, 0, 0);
      const diff = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
      if (!Number.isNaN(diff)) {
        daysLeft = Math.max(1, diff);
      }
    }

    const dailyHours = Math.max(1, Number(hoursPerDay) || 3);
    const totalHours = daysLeft * dailyHours;

    const subjectList = extractSubjects(folders);
    const subjectListText =
      subjectList.length > 0
        ? subjectList.map((s) => `- ${s.name} (Folder: ${s.folder}, Notes: ${s.noteCount})`).join("\n")
        : "- General Revision (Folder: General, Notes: 0)";

    const notesSummary = notesText(folders);
    const trimmedSyllabus = String(syllabusText || "").slice(0, 600);

    const prompt = `Create a practical exam study strategy as JSON ONLY (no markdown, no explanation).

Exam: ${examName}
Days Left: ${daysLeft}
Hours Per Day: ${dailyHours}
Total Study Hours: ${totalHours}
Difficulty: ${difficulty}
Syllabus Topics: ${trimmedSyllabus || "Not provided"}

Explicit Subjects List:
${subjectListText}

Student Notes:
${notesSummary}

Return a JSON object with this exact shape:
{
  "examName": "${examName}",
  "daysLeft": ${daysLeft},
  "totalHours": ${totalHours},
  "insight": "2-sentence strategic overview",
  "strengths": ["strength 1", "strength 2"],
  "weaknesses": ["focus area 1", "focus area 2"],
  "subjects": [
    { "name": "Subject Name", "folder": "Folder Name", "priority": "High", "reason": "short reason", "hoursAllocated": 10 }
  ],
  "weekPlan": [
    {
      "day": "Day 1",
      "focus": "Main goal",
      "tasks": [
        { "time": "2 hrs", "task": "Specific study task", "subject": "Subject Name" }
      ]
    }
  ],
  "tips": ["tip 1", "tip 2", "tip 3"]
}
Rules:
- priority must be "High", "Medium", or "Low".
- Include 5 to 7 days in weekPlan.
- Allocate hours across the listed subjects.`;

    const parsed = await askJSON(prompt);

    // Build fallback subjects from folders if AI returned none
    let subjects = Array.isArray(parsed.subjects) ? parsed.subjects : [];
    if (subjects.length === 0) {
      const source = subjectList.length > 0 ? subjectList : [{ name: "Core Syllabus", folder: "General", noteCount: 0 }];
      const perSubj = Math.max(1, Math.round(totalHours / source.length));
      subjects = source.map((s, idx) => ({
        name: s.name,
        folder: s.folder,
        priority: idx === 0 ? "High" : "Medium",
        reason: s.noteCount > 0 ? `Based on ${s.noteCount} note(s) in ${s.folder}` : "Needs fresh coverage and practice",
        hoursAllocated: perSubj,
      }));
    } else {
      subjects = subjects.map((s, idx) => ({
        name: s?.name || subjectList[idx]?.name || `Subject ${idx + 1}`,
        folder: s?.folder || subjectList[idx]?.folder || "General",
        priority: ["High", "Medium", "Low"].includes(s?.priority) ? s.priority : "Medium",
        reason: s?.reason || "Balanced revision and practice",
        hoursAllocated: Number(s?.hoursAllocated) || Math.max(1, Math.round(totalHours / subjects.length)),
      }));
    }

    const weekPlanRaw = Array.isArray(parsed.weekPlan) ? parsed.weekPlan : [];
    const weekPlan =
      weekPlanRaw.length > 0
        ? weekPlanRaw.map((d, idx) => ({
            day: d?.day || `Day ${idx + 1}`,
            focus: d?.focus || "Core Concept Review",
            tasks: Array.isArray(d?.tasks) && d.tasks.length > 0
              ? d.tasks.map((t) => ({
                  time: t?.time || `${dailyHours} hrs`,
                  task: t?.task || "Review notes and practice questions",
                  subject: t?.subject || subjects[0]?.name || "General",
                }))
              : [{ time: `${dailyHours} hrs`, task: "Review notes and solve practice problems", subject: subjects[0]?.name || "General" }],
          }))
        : [
            {
              day: "Day 1",
              focus: "High-Priority Concepts",
              tasks: [{ time: `${dailyHours} hrs`, task: "Summarize key formulas and definitions", subject: subjects[0]?.name || "General" }],
            },
          ];

    res.json({
      examName: parsed.examName || examName || "Upcoming Exam",
      daysLeft,
      totalHours,
      insight: parsed.insight || `You have ${totalHours} total hours across ${daysLeft} days. Focus first on high-weight topics and active recall.`,
      strengths: Array.isArray(parsed.strengths) && parsed.strengths.length > 0 ? parsed.strengths : ["Organized study notes available for review"],
      weaknesses: Array.isArray(parsed.weaknesses) && parsed.weaknesses.length > 0 ? parsed.weaknesses : ["Timed practice under exam conditions"],
      subjects,
      weekPlan,
      tips: Array.isArray(parsed.tips) && parsed.tips.length > 0 ? parsed.tips : ["Use active recall instead of passive rereading.", "Review mistakes right after each practice set."],
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to generate exam strategy." });
  }
});

// ------------------------------------------------------------
// 3. POST /api/ai/generate-qp
// ------------------------------------------------------------
router.post("/generate-qp", async (req, res) => {
  try {
    const {
      folders = [],
      selectedNotes = [],
      qtype = "mixed",
      difficulty = "Medium",
      count = 5,
      totalMarks = 25,
      syllabusText = "",
    } = req.body || {};

    const numQuestions = Math.max(1, Math.min(20, Number(count) || 5));
    const targetMarks = Math.max(5, Number(totalMarks) || 25);

    // Use ONLY selectedNotes if provided, otherwise use all notes
    let sourceMaterial = "";
    let primarySubject = "Study Notes";
    if (Array.isArray(selectedNotes) && selectedNotes.length > 0) {
      primarySubject = selectedNotes[0]?.subject || "Selected Notes";
      sourceMaterial = selectedNotes
        .slice(0, 30)
        .map((n) => `[${n.subject || "Subject"}] ${n.title || "Note"}: ${stripHtml(n.content || "", 240)}`)
        .join("\n");
    } else {
      sourceMaterial = notesText(folders);
      const firstSubj = extractSubjects(folders)[0];
      if (firstSubj) primarySubject = firstSubj.name;
    }

    const extraSyllabus = String(syllabusText || "").slice(0, 400);

    const prompt = `Generate a question paper as JSON ONLY based STRICTLY on the provided student notes (do NOT invent unrelated general knowledge questions if notes are present).

Question Type Mode: ${qtype} (allowed question types: "mcq", "theory", "short", "truefalse")
Difficulty: ${difficulty}
Number of Questions: ${numQuestions}
Exact Total Marks: ${targetMarks}
Extra Syllabus Context: ${extraSyllabus || "None"}

SOURCE NOTES:
${sourceMaterial}

Return JSON with this exact shape:
{
  "title": "Practice Question Paper",
  "subject": "${primarySubject}",
  "totalMarks": ${targetMarks},
  "timeMinutes": ${Math.max(15, targetMarks)},
  "instructions": "Answer all questions carefully based on your study material.",
  "questions": [
    {
      "number": 1,
      "type": "mcq",
      "question": "Question text?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "marks": 5,
      "topic": "Topic Name",
      "answer": "Option A"
    }
  ]
}
Strict rules:
- Produce exactly ${numQuestions} questions.
- If type is "mcq", options MUST have 4 strings and answer MUST match one option.
- If type is "truefalse", options MUST be ["True", "False"] and answer MUST be "True" or "False".
- If type is "theory" or "short", options MUST be [].
- The sum of all question marks MUST equal ${targetMarks}.`;

    const parsed = await askJSON(prompt);
    const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];

    if (rawQuestions.length === 0) {
      throw new Error("AI did not return any questions. Please try again.");
    }

    // Sanitize each question and ensure valid types/options
    const validTypes = ["mcq", "theory", "short", "truefalse"];
    const sanitized = rawQuestions.slice(0, numQuestions).map((q, idx) => {
      let type = String(q?.type || (qtype === "mixed" ? "short" : qtype)).toLowerCase();
      if (!validTypes.includes(type)) type = qtype !== "mixed" && validTypes.includes(qtype) ? qtype : "short";

      let options = Array.isArray(q?.options) ? q.options.map(String) : [];
      if (type === "mcq") {
        while (options.length < 4) {
          options.push(`Option ${String.fromCharCode(65 + options.length)}`);
        }
        options = options.slice(0, 4);
      } else if (type === "truefalse") {
        options = ["True", "False"];
      } else {
        options = [];
      }

      let answer = q?.answer ? String(q.answer) : "";
      if (type === "mcq" && !options.includes(answer)) {
        answer = options[0];
      }
      if (type === "truefalse" && !["True", "False"].includes(answer)) {
        answer = "True";
      }

      return {
        number: idx + 1,
        type,
        question: q?.question || `Question ${idx + 1}`,
        options,
        marks: Math.max(1, Math.round(Number(q?.marks) || Math.floor(targetMarks / rawQuestions.length) || 1)),
        topic: q?.topic || primarySubject,
        answer: answer || "Refer to study notes.",
      };
    });

    // Adjust marks so they sum exactly to targetMarks
    let currentSum = sanitized.reduce((sum, q) => sum + q.marks, 0);
    if (currentSum !== targetMarks && sanitized.length > 0) {
      const base = Math.floor(targetMarks / sanitized.length);
      let remainder = targetMarks - base * sanitized.length;
      for (let i = 0; i < sanitized.length; i++) {
        sanitized[i].marks = base + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder--;
      }
    }

    res.json({
      title: parsed.title || `${primarySubject} Practice Paper`,
      subject: parsed.subject || primarySubject,
      totalMarks: targetMarks,
      timeMinutes: Number(parsed.timeMinutes) || Math.max(15, targetMarks),
      instructions: parsed.instructions || "Read every question carefully and answer all questions.",
      questions: sanitized,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to generate question paper." });
  }
});

// ------------------------------------------------------------
// 4. POST /api/ai/check-answers
// ------------------------------------------------------------
router.post("/check-answers", async (req, res) => {
  try {
    const { questions = [], studentAnswers = {} } = req.body || {};

    if (!Array.isArray(questions) || questions.length === 0) {
      throw new Error("No questions provided to grade.");
    }

    const gradingInput = questions.map((q, idx) => ({
      number: q.number || idx + 1,
      type: q.type || "short",
      question: q.question || "",
      marksPossible: Number(q.marks) || 1,
      correctAnswer: q.answer || "",
      topic: q.topic || "General",
      studentAnswer: studentAnswers[idx] !== undefined ? String(studentAnswers[idx]) : "",
    }));

    const prompt = `Grade the student's answers and return JSON ONLY.
Rules:
- For "mcq" and "truefalse", award full marks if exact/equivalent match, else 0.
- For "theory" and "short", award fair partial marks based on accuracy and completeness.
- Give brief constructive feedback per question.

QUESTIONS AND ANSWERS:
${JSON.stringify(gradingInput)}

Return JSON with this exact shape:
{
  "totalObtained": 0,
  "totalPossible": 25,
  "percentage": 0,
  "grade": "B",
  "feedback": "Overall summary for the student",
  "evaluations": [
    {
      "number": 1,
      "marksObtained": 5,
      "marksPossible": 5,
      "correct": true,
      "feedback": "Short explanation",
      "topic": "Topic"
    }
  ]
}`;

    const parsed = await askJSON(prompt);
    const rawEvals = Array.isArray(parsed.evaluations) ? parsed.evaluations : [];

    // Sanitize evaluations aligned with input questions
    const evaluations = gradingInput.map((item, idx) => {
      const found = rawEvals.find((e) => Number(e?.number) === item.number) || rawEvals[idx] || {};
      const marksPossible = item.marksPossible;
      let marksObtained = Number(found.marksObtained);
      if (Number.isNaN(marksObtained)) marksObtained = 0;
      marksObtained = Math.max(0, Math.min(marksPossible, marksObtained));

      const isCorrect =
        typeof found.correct === "boolean"
          ? found.correct
          : marksObtained === marksPossible;

      return {
        number: item.number,
        marksObtained,
        marksPossible,
        correct: isCorrect,
        feedback: found.feedback || (isCorrect ? "Good answer!" : `Expected: ${item.correctAnswer}`),
        topic: found.topic || item.topic,
      };
    });

    const totalPossible = evaluations.reduce((s, e) => s + e.marksPossible, 0) || 1;
    const totalObtained = evaluations.reduce((s, e) => s + e.marksObtained, 0);
    const percentage = Math.round((totalObtained / totalPossible) * 100);

    let grade = parsed.grade;
    if (!grade) {
      if (percentage >= 90) grade = "A+";
      else if (percentage >= 80) grade = "A";
      else if (percentage >= 70) grade = "B";
      else if (percentage >= 60) grade = "C";
      else if (percentage >= 50) grade = "D";
      else grade = "F";
    }

    res.json({
      totalObtained,
      totalPossible,
      percentage,
      grade,
      feedback: parsed.feedback || `You scored ${totalObtained} out of ${totalPossible} (${percentage}%).`,
      evaluations,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to grade answers." });
  }
});

// ------------------------------------------------------------
// 5. POST /api/ai/analyze-gaps
// ------------------------------------------------------------
router.post("/analyze-gaps", async (req, res) => {
  try {
    const { questionPaperText = "", folders = [], marksHistory = [] } = req.body || {};

    const notesSummary = notesText(folders);
    const trimmedPaper = String(questionPaperText || "").slice(0, 1200);
    const recentMarks = Array.isArray(marksHistory)
      ? marksHistory.slice(0, 15).map((m) => `${m.subject} (${m.exam}): ${m.got}/${m.total} (${m.pct}%)`).join("\n")
      : "No marks recorded.";

    const prompt = `Analyze this student's knowledge gaps based on their question paper, study notes, and marks history. Return JSON ONLY.

QUESTION PAPER / INPUT:
${trimmedPaper || "No question paper text provided."}

MARKS HISTORY:
${recentMarks || "None"}

STUDY NOTES:
${notesSummary}

Return JSON with this exact shape:
{
  "strongAreas": [{ "topic": "Topic", "score": 82, "reason": "Why it is strong" }],
  "weakAreas": [{ "topic": "Topic", "score": 45, "reason": "Why it needs work" }],
  "overallScore": 68,
  "trend": "stable",
  "insight": "2-sentence diagnostic summary",
  "recommendations": ["Actionable recommendation 1", "Actionable recommendation 2", "Actionable recommendation 3"]
}
Rules:
- trend must be one of "improving", "declining", or "stable".
- score and overallScore must be numbers between 0 and 100.`;

    const parsed = await askJSON(prompt);

    const normalizeAreas = (arr, defaultScore) =>
      Array.isArray(arr)
        ? arr.map((a) => ({
            topic: a?.topic || "General Topic",
            score: Math.max(0, Math.min(100, Number(a?.score) || defaultScore)),
            reason: a?.reason || "Based on available notes and scores.",
          }))
        : [];

    const strongAreas = normalizeAreas(parsed.strongAreas, 80);
    const weakAreas = normalizeAreas(parsed.weakAreas, 45);
    const validTrends = ["improving", "declining", "stable"];
    const trend = validTrends.includes(parsed.trend) ? parsed.trend : "stable";

    res.json({
      strongAreas,
      weakAreas,
      overallScore: Math.max(0, Math.min(100, Number(parsed.overallScore) || 65)),
      trend,
      insight: parsed.insight || "Your notes and test history highlight clear strengths alongside topics that need targeted practice.",
      recommendations:
        Array.isArray(parsed.recommendations) && parsed.recommendations.length > 0
          ? parsed.recommendations
          : ["Revisit weak topics with active recall quizzes.", "Summarize key concepts in your own words."],
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Gap analysis failed." });
  }
});

// ------------------------------------------------------------
// 6. POST /api/ai/burnout-tips
// ------------------------------------------------------------
router.post("/burnout-tips", async (req, res) => {
  try {
    const { checkin = {}, score = 50, workPct = 50 } = req.body || {};

    const prompt = `Give a student exactly 4 personalized burnout recovery tips as JSON ONLY.

Check-in Data:
- Study Hours: ${checkin.studyHours ?? 6}
- Sleep Hours: ${checkin.sleepHours ?? 7}
- Energy (1-10): ${checkin.energy ?? 5}
- Focus (1-10): ${checkin.focus ?? 5}
- Stress (1-10): ${checkin.stress ?? 5}
- Mood: ${checkin.mood || "Okay"}
- Breaks: ${checkin.breaks || "some"}
- Meals: ${checkin.meals || "okay"}
- Symptoms: ${Array.isArray(checkin.symptoms) ? checkin.symptoms.join(", ") : "none"}
- Burnout Risk Score: ${score}/100
- Work-Balance %: ${workPct}%

Return JSON:
{
  "tips": [
    { "icon": "💧", "title": "Short Title", "desc": "1-2 sentence practical action", "tag": "Do now" }
  ]
}
Strict rules:
- Exactly 4 tips.
- Each tip's tag MUST be one of: "Do now", "Tonight", "This week", "Habit".`;

    const parsed = await askJSON(prompt);
    const allowedTags = ["Do now", "Tonight", "This week", "Habit"];

    const fallbackTips = [
      { icon: "💧", title: "Step Away & Hydrate", desc: "Take a 10-minute screen-free break and drink a full glass of water.", tag: "Do now" },
      { icon: "🌙", title: "Wind Down Early", desc: "Stop studying 45 minutes before bed so your brain can rest properly.", tag: "Tonight" },
      { icon: "📅", title: "Trim One Task", desc: "Move one low-priority task off your plate this week to lower pressure.", tag: "This week" },
      { icon: "⏱️", title: "25/5 Study Blocks", desc: "Use short focused blocks with real 5-minute breaks to prevent fatigue.", tag: "Habit" },
    ];

    const rawTips = Array.isArray(parsed.tips) ? parsed.tips : [];
    const tips = [0, 1, 2, 3].map((i) => {
      const t = rawTips[i] || fallbackTips[i];
      return {
        icon: t?.icon || fallbackTips[i].icon,
        title: t?.title || fallbackTips[i].title,
        desc: t?.desc || fallbackTips[i].desc,
        tag: allowedTags.includes(t?.tag) ? t.tag : allowedTags[i],
      };
    });

    res.json({ tips });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to get burnout tips." });
  }
});

module.exports = router;
